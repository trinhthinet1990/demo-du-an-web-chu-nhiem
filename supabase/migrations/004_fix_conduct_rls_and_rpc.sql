-- ============================================================================
-- 004_fix_conduct_rls_and_rpc.sql
-- 1. Sửa lỗi RLS 42501 khi Ban cán sự / Tổ trưởng gửi sự kiện thi đua
-- 2. Sửa lỗi lệch kiểu dữ liệu numeric/bigint trong hàm tổng hợp điểm tuần
-- ============================================================================

-- 1. HÀM KIỂM TRA HỌC SINH AN TOÀN (SECURITY DEFINER - không lộ bảng students)
CREATE OR REPLACE FUNCTION public.student_belongs_to_class(p_student_id uuid, p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.students
    WHERE id = p_student_id
      AND class_id = p_class_id
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_leader_of_student(p_class_id uuid, p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.students s
    WHERE s.id = p_student_id
      AND s.class_id = p_class_id
      AND s.group_id IS NOT NULL
      AND public.is_group_leader_of(p_class_id, s.group_id)
  );
$$;

-- 2. CẬP NHẬT CHÍNH SÁCH INSERT CHO conduct_events
DROP POLICY IF EXISTS "events_insert_teacher_or_officers" ON public.conduct_events;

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
  AND public.student_belongs_to_class(student_id, class_id)
  AND (
    public.is_homeroom_teacher(class_id)
    OR (
      status = 'pending'
      AND reviewed_by IS NULL
      AND (
        public.is_class_officer(class_id)
        OR public.is_group_leader_of_student(class_id, student_id)
      )
    )
  )
);

-- 3. SỬA KIỂU DỮ LIỆU TRẢ VỀ TRONG get_weekly_group_scores (Ép kiểu ::bigint)
CREATE OR REPLACE FUNCTION public.get_weekly_group_scores(p_class_id uuid, p_week_id uuid)
RETURNS TABLE (
  group_id uuid,
  group_name text,
  student_count bigint,
  total_bonus bigint,
  total_penalty bigint,
  average_score numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base int;
BEGIN
  IF NOT public.is_class_member(p_class_id) THEN
    RAISE EXCEPTION 'Bạn không thuộc lớp học này.';
  END IF;

  SELECT base_weekly_score INTO v_base FROM public.classes WHERE id = p_class_id;

  RETURN QUERY
  WITH student_totals AS (
    SELECT
      s.id AS sid,
      s.group_id AS gid,
      COALESCE(SUM(CASE WHEN e.points_snapshot > 0 THEN e.points_snapshot ELSE 0 END), 0)::bigint AS bonus_pts,
      COALESCE(SUM(CASE WHEN e.points_snapshot < 0 THEN e.points_snapshot ELSE 0 END), 0)::bigint AS penalty_pts,
      (v_base + COALESCE(SUM(e.points_snapshot), 0))::bigint AS final_score
    FROM public.students s
    LEFT JOIN public.conduct_events e
      ON e.student_id = s.id
     AND e.week_id = p_week_id
     AND e.status IN ('approved', 'adjusted')
    WHERE s.class_id = p_class_id AND s.status = 'active'
    GROUP BY s.id, s.group_id
  )
  SELECT
    g.id,
    g.name,
    COUNT(st.sid)::bigint AS student_count,
    COALESCE(SUM(st.bonus_pts), 0)::bigint AS total_bonus,
    COALESCE(SUM(st.penalty_pts), 0)::bigint AS total_penalty,
    ROUND(COALESCE(AVG(st.final_score), v_base)::numeric, 2) AS average_score
  FROM public.study_groups g
  LEFT JOIN student_totals st ON st.gid = g.id
  WHERE g.class_id = p_class_id
  GROUP BY g.id, g.name, g.sort_order
  ORDER BY average_score DESC, g.sort_order ASC;
END;
$$;

-- 4. CỦNG CỐ ÉP KIỂU AN TOÀN CHO get_weekly_student_scores
CREATE OR REPLACE FUNCTION public.get_weekly_student_scores(p_class_id uuid, p_week_id uuid)
RETURNS TABLE (
  student_id uuid,
  student_code text,
  full_name text,
  group_id uuid,
  group_name text,
  base_score int,
  bonus_points bigint,
  penalty_points bigint,
  total_score bigint,
  event_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base int;
  v_is_teacher_or_officer boolean;
  v_leader_group uuid;
BEGIN
  IF NOT public.is_class_member(p_class_id) THEN
    RAISE EXCEPTION 'Bạn không thuộc lớp học này.';
  END IF;

  SELECT base_weekly_score INTO v_base FROM public.classes WHERE id = p_class_id;
  v_is_teacher_or_officer := public.is_homeroom_teacher(p_class_id) OR public.is_class_officer(p_class_id);

  SELECT cm.group_id INTO v_leader_group
  FROM public.class_memberships cm
  WHERE cm.class_id = p_class_id
    AND cm.user_id = auth.uid()
    AND cm.role = 'group_leader'
    AND cm.status = 'active'
  LIMIT 1;

  RETURN QUERY
  SELECT
    s.id,
    s.student_code,
    s.full_name,
    s.group_id,
    g.name,
    v_base,
    COALESCE(SUM(CASE WHEN e.points_snapshot > 0 THEN e.points_snapshot ELSE 0 END), 0)::bigint AS bonus_points,
    COALESCE(SUM(CASE WHEN e.points_snapshot < 0 THEN e.points_snapshot ELSE 0 END), 0)::bigint AS penalty_points,
    (v_base + COALESCE(SUM(e.points_snapshot), 0))::bigint AS total_score,
    COUNT(e.id)::bigint AS event_count
  FROM public.students s
  LEFT JOIN public.study_groups g ON g.id = s.group_id
  LEFT JOIN public.conduct_events e
    ON e.student_id = s.id
   AND e.week_id = p_week_id
   AND e.status IN ('approved', 'adjusted')
  WHERE s.class_id = p_class_id
    AND s.status = 'active'
    AND (
      v_is_teacher_or_officer
      OR (v_leader_group IS NOT NULL AND s.group_id = v_leader_group)
      OR public.is_student_owner(s.id)
      OR public.is_guardian_of_student(s.id)
    )
  GROUP BY s.id, s.student_code, s.full_name, s.group_id, g.name, g.sort_order
  ORDER BY total_score DESC, s.student_code ASC;
END;
$$;
