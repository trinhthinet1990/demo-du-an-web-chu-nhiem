-- ============================================================================
-- 001_initial_schema.sql
-- Hệ thống quản lý lớp học trực tuyến - Trường THPT Nam Tiền Hải
-- Tạo ENUM, 13 bảng cốt lõi, ràng buộc, chỉ mục và trigger tự động
-- ============================================================================

-- 1. CÁC KIỂU DỮ LIỆU LIỆT KÊ (ENUM)
DO $$ BEGIN
  CREATE TYPE public.member_role AS ENUM (
    'homeroom_teacher',
    'class_officer',
    'group_leader',
    'student',
    'parent'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.criterion_type AS ENUM ('bonus', 'penalty');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.criterion_scope AS ENUM ('student', 'group');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.week_status AS ENUM ('open', 'locked');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.conduct_event_status AS ENUM (
    'pending',
    'approved',
    'rejected',
    'adjusted'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.announcement_status AS ENUM ('active', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. HÀM TỰ ĐỘNG CẬP NHẬT updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. KHỞI TẠO 13 BẢNG CỐT LÕI (GIAI ĐOẠN 1)
-- ============================================================================

-- Bảng 1: profiles (Đồng bộ 1:1 với auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Bảng 2: classes (Danh sách lớp học)
CREATE TABLE IF NOT EXISTS public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  school_year text NOT NULL,
  base_weekly_score int NOT NULL DEFAULT 100,
  homeroom_teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (name, school_year)
);

-- Bảng 3: study_groups (Tổ học tập)
CREATE TABLE IF NOT EXISTS public.study_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, name)
);

-- Bảng 4: students (Hồ sơ số tối giản & sơ đồ chỗ ngồi)
CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  group_id uuid REFERENCES public.study_groups(id) ON DELETE SET NULL,
  student_code text NOT NULL,
  full_name text NOT NULL,
  date_of_birth date,
  gender text CHECK (gender IS NULL OR gender IN ('Nam', 'Nữ', 'Khác')),
  seat_row int CHECK (seat_row IS NULL OR seat_row > 0),
  seat_col int CHECK (seat_col IS NULL OR seat_col > 0),
  parent_contact_name text,
  parent_contact_phone text,
  strengths text,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'transferred')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, student_code)
);

-- Bảng 5: class_memberships (Bảng phân quyền trung tâm)
CREATE TABLE IF NOT EXISTS public.class_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.member_role NOT NULL,
  group_id uuid REFERENCES public.study_groups(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, user_id, role),
  CHECK (role <> 'group_leader' OR group_id IS NOT NULL)
);

-- Bảng 6: student_guardians (Liên kết Nhiều–Nhiều Phụ huynh & Học sinh)
CREATE TABLE IF NOT EXISTS public.student_guardians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  parent_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  relationship text NOT NULL DEFAULT 'Phụ huynh',
  verified_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  verified_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, parent_user_id)
);

-- Bảng 7: invitation_codes (Mã mời dùng 1 lần do GVCN phát hành)
CREATE TABLE IF NOT EXISTS public.invitation_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  role public.member_role NOT NULL CHECK (role <> 'homeroom_teacher'),
  group_id uuid REFERENCES public.study_groups(id) ON DELETE SET NULL,
  student_id uuid REFERENCES public.students(id) ON DELETE CASCADE,
  relationship text,
  expires_at timestamptz NOT NULL,
  used_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  used_at timestamptz,
  is_revoked boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Bảng 8: conduct_criteria (Danh mục tiêu chí thi đua do GVCN cấu hình)
CREATE TABLE IF NOT EXISTS public.conduct_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL,
  type public.criterion_type NOT NULL,
  default_points int NOT NULL,
  applies_to public.criterion_scope NOT NULL DEFAULT 'student',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (type = 'bonus' AND default_points > 0) OR
    (type = 'penalty' AND default_points < 0)
  )
);

-- Bảng 9: conduct_weeks (Các kỳ thi đua theo tuần)
CREATE TABLE IF NOT EXISTS public.conduct_weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  week_number int NOT NULL CHECK (week_number > 0),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status public.week_status NOT NULL DEFAULT 'open',
  locked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  locked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, week_number),
  CHECK (end_date >= start_date)
);

-- Bảng 10: conduct_events (Sự kiện nề nếp/thành tích gốc có lịch sử)
CREATE TABLE IF NOT EXISTS public.conduct_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  week_id uuid NOT NULL REFERENCES public.conduct_weeks(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  group_id uuid REFERENCES public.study_groups(id) ON DELETE SET NULL,
  criterion_id uuid NOT NULL REFERENCES public.conduct_criteria(id) ON DELETE RESTRICT,
  event_date date NOT NULL DEFAULT CURRENT_DATE,
  points_snapshot int NOT NULL,
  note text,
  status public.conduct_event_status NOT NULL DEFAULT 'pending',
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Bảng 11: announcements (Bảng tin lớp học)
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  category text NOT NULL DEFAULT 'Thông báo chung',
  target_roles text[] NOT NULL DEFAULT ARRAY['student', 'parent', 'class_officer', 'group_leader']::text[],
  due_at timestamptz,
  attachment_url text,
  status public.announcement_status NOT NULL DEFAULT 'active',
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Bảng 12: announcement_acknowledgements (Lịch sử xác nhận đã đọc)
CREATE TABLE IF NOT EXISTS public.announcement_acknowledgements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id uuid NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id uuid REFERENCES public.students(id) ON DELETE CASCADE,
  acknowledged_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (announcement_id, user_id, student_id)
);

-- Bảng 13: audit_logs (Nhật ký kiểm toán chỉ chèn, cấm sửa/xóa)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  old_data jsonb,
  new_data jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. CHỈ MỤC TỐI ƯU TRUY VẤN VÀ RLS (INDEXES)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_study_groups_class ON public.study_groups(class_id);
CREATE INDEX IF NOT EXISTS idx_students_class_group ON public.students(class_id, group_id);
CREATE INDEX IF NOT EXISTS idx_students_user ON public.students(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_user_class ON public.class_memberships(user_id, class_id, status);
CREATE INDEX IF NOT EXISTS idx_memberships_class_role ON public.class_memberships(class_id, role, status);
CREATE INDEX IF NOT EXISTS idx_guardians_parent ON public.student_guardians(parent_user_id);
CREATE INDEX IF NOT EXISTS idx_guardians_student ON public.student_guardians(student_id);
CREATE INDEX IF NOT EXISTS idx_invites_class ON public.invitation_codes(class_id);
CREATE INDEX IF NOT EXISTS idx_criteria_class_active ON public.conduct_criteria(class_id, is_active);
CREATE INDEX IF NOT EXISTS idx_weeks_class_status ON public.conduct_weeks(class_id, status);
CREATE INDEX IF NOT EXISTS idx_events_class_week_status ON public.conduct_events(class_id, week_id, status);
CREATE INDEX IF NOT EXISTS idx_events_student_week ON public.conduct_events(student_id, week_id);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON public.conduct_events(created_by);
CREATE INDEX IF NOT EXISTS idx_announcements_class_status ON public.announcements(class_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_acks_announcement ON public.announcement_acknowledgements(announcement_id);
CREATE INDEX IF NOT EXISTS idx_acks_user ON public.announcement_acknowledgements(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_class_created ON public.audit_logs(class_id, created_at DESC);

-- ============================================================================
-- 5. TRIGGER TỰ ĐỘNG CẬP NHẬT updated_at VÀ TẠO PROFILE KHI ĐĂNG NHẬP LẦN ĐẦU
-- ============================================================================
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_classes_updated_at ON public.classes;
CREATE TRIGGER trg_classes_updated_at BEFORE UPDATE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_students_updated_at ON public.students;
CREATE TRIGGER trg_students_updated_at BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_memberships_updated_at ON public.class_memberships;
CREATE TRIGGER trg_memberships_updated_at BEFORE UPDATE ON public.class_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_criteria_updated_at ON public.conduct_criteria;
CREATE TRIGGER trg_criteria_updated_at BEFORE UPDATE ON public.conduct_criteria
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_events_updated_at ON public.conduct_events;
CREATE TRIGGER trg_events_updated_at BEFORE UPDATE ON public.conduct_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_announcements_updated_at ON public.announcements;
CREATE TRIGGER trg_announcements_updated_at BEFORE UPDATE ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Tự động tạo dòng trong public.profiles mỗi khi có người dùng mới đăng nhập qua Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data ->> 'full_name',
      NEW.raw_user_meta_data ->> 'name',
      split_part(COALESCE(NEW.email, 'nguoidung'), '@', 1)
    ),
    NEW.email
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name),
      updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
