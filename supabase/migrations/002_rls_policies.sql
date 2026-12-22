-- ============================================================================
-- 002_rls_policies.sql
-- Bật RLS cho toàn bộ 13 bảng và thiết lập chính sách truy cập chi tiết
-- ============================================================================

-- 1. CÁC HÀM HỖ TRỢ KIỂM TRA QUYỀN (SECURITY DEFINER để tránh lỗi đệ quy RLS)
CREATE OR REPLACE FUNCTION public.is_homeroom_teacher(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.class_memberships
    WHERE class_id = p_class_id
      AND user_id = auth.uid()
      AND role = 'homeroom_teacher'
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_class_member(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.class_memberships
    WHERE class_id = p_class_id
      AND user_id = auth.uid()
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_class_officer(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.class_memberships
    WHERE class_id = p_class_id
      AND user_id = auth.uid()
      AND role = 'class_officer'
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_leader_of(p_class_id uuid, p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.class_memberships
    WHERE class_id = p_class_id
      AND user_id = auth.uid()
      AND role = 'group_leader'
      AND group_id = p_group_id
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_guardian_of_student(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.student_guardians sg
    JOIN public.students s ON s.id = sg.student_id
    JOIN public.class_memberships cm
      ON cm.class_id = s.class_id
     AND cm.user_id = auth.uid()
     AND cm.role = 'parent'
     AND cm.status = 'active'
    WHERE sg.student_id = p_student_id
      AND sg.parent_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_student_owner(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.students s
    JOIN public.class_memberships cm
      ON cm.class_id = s.class_id
     AND cm.user_id = auth.uid()
     AND cm.role = 'student'
     AND cm.status = 'active'
    WHERE s.id = p_student_id
      AND s.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.user_has_any_role_in_class(p_class_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.class_memberships
    WHERE class_id = p_class_id
      AND user_id = auth.uid()
      AND status = 'active'
      AND role::text = ANY(p_roles)
  );
$$;

-- 2. BẬT RLS CHO TẤT CẢ 13 BẢNG
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitation_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conduct_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conduct_weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conduct_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_acknowledgements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. CHÍNH SÁCH RLS CHI TIẾT TỪNG BẢNG (CHỈ CHO authenticated, CHẶN anon 100%)
-- ============================================================================

-- --- BẢNG 1: profiles ---
CREATE POLICY "profiles_select_self_or_teacher"
ON public.profiles FOR SELECT TO authenticated
USING (
  id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.class_memberships cm_target
    WHERE cm_target.user_id = profiles.id
      AND public.is_homeroom_teacher(cm_target.class_id)
  )
);

CREATE POLICY "profiles_update_self"
ON public.profiles FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- --- BẢNG 2: classes ---
CREATE POLICY "classes_select_member"
ON public.classes FOR SELECT TO authenticated
USING (public.is_class_member(id));

CREATE POLICY "classes_update_teacher"
ON public.classes FOR UPDATE TO authenticated
USING (public.is_homeroom_teacher(id))
WITH CHECK (public.is_homeroom_teacher(id));

-- --- BẢNG 3: study_groups ---
CREATE POLICY "study_groups_select_member"
ON public.study_groups FOR SELECT TO authenticated
USING (public.is_class_member(class_id));

CREATE POLICY "study_groups_manage_teacher"
ON public.study_groups FOR ALL TO authenticated
USING (public.is_homeroom_teacher(class_id))
WITH CHECK (public.is_homeroom_teacher(class_id));

-- --- BẢNG 4: students (Bảng gốc chứa SĐT phụ huynh -> Ẩn khỏi Ban cán sự!) ---
CREATE POLICY "students_select_authorized"
ON public.students FOR SELECT TO authenticated
USING (
  public.is_homeroom_teacher(class_id)
  OR public.is_student_owner(id)
  OR public.is_guardian_of_student(id)
);

CREATE POLICY "students_manage_teacher"
ON public.students FOR INSERT TO authenticated
WITH CHECK (public.is_homeroom_teacher(class_id));

CREATE POLICY "students_update_teacher"
ON public.students FOR UPDATE TO authenticated
USING (public.is_homeroom_teacher(class_id))
WITH CHECK (public.is_homeroom_teacher(class_id));

CREATE POLICY "students_delete_teacher"
ON public.students FOR DELETE TO authenticated
USING (public.is_homeroom_teacher(class_id));

-- --- BẢNG 5: class_memberships (Cấm người dùng tự gán quyền) ---
CREATE POLICY "memberships_select_self_or_teacher"
ON public.class_memberships FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR public.is_homeroom_teacher(class_id)
);

CREATE POLICY "memberships_update_teacher"
ON public.class_memberships FOR UPDATE TO authenticated
USING (
  public.is_homeroom_teacher(class_id)
  AND role <> 'homeroom_teacher'
)
WITH CHECK (
  public.is_homeroom_teacher(class_id)
  AND role <> 'homeroom_teacher'
);

-- --- BẢNG 6: student_guardians ---
CREATE POLICY "guardians_select_self_or_teacher"
ON public.student_guardians FOR SELECT TO authenticated
USING (
  parent_user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = student_guardians.student_id
      AND public.is_homeroom_teacher(s.class_id)
  )
);

CREATE POLICY "guardians_delete_teacher"
ON public.student_guardians FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = student_guardians.student_id
      AND public.is_homeroom_teacher(s.class_id)
  )
);

-- --- BẢNG 7: invitation_codes (Chỉ GVCN thấy và quản lý; người dùng đổi qua RPC) ---
CREATE POLICY "invites_manage_teacher"
ON public.invitation_codes FOR ALL TO authenticated
USING (public.is_homeroom_teacher(class_id))
WITH CHECK (public.is_homeroom_teacher(class_id));

-- --- BẢNG 8: conduct_criteria ---
CREATE POLICY "criteria_select_member"
ON public.conduct_criteria FOR SELECT TO authenticated
USING (
  public.is_homeroom_teacher(class_id)
  OR (public.is_class_member(class_id) AND is_active = true)
);

CREATE POLICY "criteria_manage_teacher"
ON public.conduct_criteria FOR ALL TO authenticated
USING (public.is_homeroom_teacher(class_id))
WITH CHECK (public.is_homeroom_teacher(class_id));

-- --- BẢNG 9: conduct_weeks ---
CREATE POLICY "weeks_select_member"
ON public.conduct_weeks FOR SELECT TO authenticated
USING (public.is_class_member(class_id));

CREATE POLICY "weeks_manage_teacher"
ON public.conduct_weeks FOR ALL TO authenticated
USING (public.is_homeroom_teacher(class_id))
WITH CHECK (public.is_homeroom_teacher(class_id));

-- --- BẢNG 10: conduct_events ---
CREATE POLICY "events_select_by_role"
ON public.conduct_events FOR SELECT TO authenticated
USING (
  public.is_homeroom_teacher(class_id)
  OR public.is_class_officer(class_id)
  OR (group_id IS NOT NULL AND public.is_group_leader_of(class_id, group_id))
  OR (
    status IN ('approved', 'adjusted')
    AND (
      public.is_student_owner(student_id)
      OR public.is_guardian_of_student(student_id)
    )
  )
);

CREATE POLICY "events_insert_teacher_or_officers"
ON public.conduct_events FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.conduct_weeks w
    WHERE w.id = week_id
      AND w.class_id = conduct_events.class_id
      AND w.status = 'open'
  )
  AND EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = student_id
      AND s.class_id = conduct_events.class_id
  )
  AND (
    public.is_homeroom_teacher(class_id)
    OR (
      status = 'pending'
      AND reviewed_by IS NULL
      AND (
        public.is_class_officer(class_id)
        OR EXISTS (
          SELECT 1 FROM public.students s
          WHERE s.id = student_id
            AND s.group_id IS NOT NULL
            AND public.is_group_leader_of(class_id, s.group_id)
        )
      )
    )
  )
);

CREATE POLICY "events_update_teacher"
ON public.conduct_events FOR UPDATE TO authenticated
USING (public.is_homeroom_teacher(class_id))
WITH CHECK (public.is_homeroom_teacher(class_id));

CREATE POLICY "events_update_officer_pending_only"
ON public.conduct_events FOR UPDATE TO authenticated
USING (
  created_by = auth.uid()
  AND status = 'pending'
  AND EXISTS (
    SELECT 1 FROM public.conduct_weeks w
    WHERE w.id = week_id AND w.status = 'open'
  )
  AND (
    public.is_class_officer(class_id)
    OR (group_id IS NOT NULL AND public.is_group_leader_of(class_id, group_id))
  )
)
WITH CHECK (
  created_by = auth.uid()
  AND status = 'pending'
  AND reviewed_by IS NULL
  AND EXISTS (
    SELECT 1 FROM public.conduct_weeks w
    WHERE w.id = week_id AND w.status = 'open'
  )
);

CREATE POLICY "events_delete_officer_pending_only"
ON public.conduct_events FOR DELETE TO authenticated
USING (
  created_by = auth.uid()
  AND status = 'pending'
  AND EXISTS (
    SELECT 1 FROM public.conduct_weeks w
    WHERE w.id = week_id AND w.status = 'open'
  )
  AND (
    public.is_homeroom_teacher(class_id)
    OR public.is_class_officer(class_id)
    OR (group_id IS NOT NULL AND public.is_group_leader_of(class_id, group_id))
  )
);

-- --- BẢNG 11: announcements ---
CREATE POLICY "announcements_select_by_target"
ON public.announcements FOR SELECT TO authenticated
USING (
  public.is_homeroom_teacher(class_id)
  OR public.user_has_any_role_in_class(class_id, target_roles)
);

CREATE POLICY "announcements_manage_teacher"
ON public.announcements FOR ALL TO authenticated
USING (public.is_homeroom_teacher(class_id))
WITH CHECK (public.is_homeroom_teacher(class_id));

-- --- BẢNG 12: announcement_acknowledgements ---
CREATE POLICY "acks_select_self_or_teacher"
ON public.announcement_acknowledgements FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.announcements a
    WHERE a.id = announcement_acknowledgements.announcement_id
      AND public.is_homeroom_teacher(a.class_id)
  )
);

CREATE POLICY "acks_insert_self_authorized"
ON public.announcement_acknowledgements FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.announcements a
    WHERE a.id = announcement_id
      AND a.status = 'active'
      AND (
        public.is_homeroom_teacher(a.class_id)
        OR public.user_has_any_role_in_class(a.class_id, a.target_roles)
      )
  )
  AND (
    student_id IS NULL
    OR public.is_student_owner(student_id)
    OR public.is_guardian_of_student(student_id)
  )
);

-- --- BẢNG 13: audit_logs (Chỉ GVCN đọc; cấm mọi người tự INSERT/UPDATE/DELETE) ---
CREATE POLICY "audit_logs_select_teacher_only"
ON public.audit_logs FOR SELECT TO authenticated
USING (public.is_homeroom_teacher(class_id));
