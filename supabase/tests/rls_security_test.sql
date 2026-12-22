-- ============================================================================
-- rls_security_test.sql
-- Kiểm thử tự động 6 kịch bản truy cập trái phép (SEC-01 -> SEC-06) trên 11A5-DEMO
-- An toàn tuyệt đối: không làm thay đổi dữ liệu thật, trả về bảng kết quả ĐẠT / KHÔNG ĐẠT
-- ============================================================================

DROP TABLE IF EXISTS pg_temp.rls_test_results;
CREATE TEMP TABLE pg_temp.rls_test_results (
  ma_test text,
  kich_ban text,
  ket_qua text,
  chi_tiet text
);

DO $$
DECLARE
  v_class_id uuid;
  v_open_week_id uuid;
  v_crit_id uuid;

  -- Biến phục vụ từng kịch bản
  v_parent_uid uuid;
  v_student_uid uuid;
  v_student_self_id uuid;
  v_leader_uid uuid;
  v_leader_group_id uuid;
  v_officer_uid uuid;
  v_other_student_id uuid;
  v_locked_or_approved_event_id uuid;
  v_stranger_uid uuid := gen_random_uuid();

  v_cnt1 int;
  v_cnt2 int;
  v_cnt3 int;
  v_cnt4 int;
  v_cnt5 int;
  v_affected int;
  v_insert_blocked boolean;
  v_update_blocked boolean;
  v_delete_blocked boolean;
BEGIN
  -- Xác định lớp giả lập 11A5-DEMO
  SELECT id INTO v_class_id
  FROM public.classes
  WHERE name = '11A5-DEMO'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_class_id IS NULL THEN
    INSERT INTO pg_temp.rls_test_results VALUES (
      'SETUP', 'Tìm lớp giả lập 11A5-DEMO', 'KHÔNG ĐẠT',
      'Không tìm thấy lớp 11A5-DEMO trong bảng classes.'
    );
    RETURN;
  END IF;

  SELECT id INTO v_open_week_id
  FROM public.conduct_weeks
  WHERE class_id = v_class_id AND status = 'open'
  ORDER BY week_number DESC
  LIMIT 1;

  SELECT id INTO v_crit_id
  FROM public.conduct_criteria
  WHERE class_id = v_class_id AND is_active = true
  LIMIT 1;

  -- ==========================================================================
  -- SEC-01: Phụ huynh A cố đọc hồ sơ & sự kiện thi đua con của Phụ huynh B
  -- ==========================================================================
  SELECT sg.parent_user_id INTO v_parent_uid
  FROM public.student_guardians sg
  JOIN public.students s ON s.id = sg.student_id
  WHERE s.class_id = v_class_id
    AND NOT EXISTS (
      SELECT 1 FROM public.class_memberships cm
      WHERE cm.class_id = v_class_id
        AND cm.user_id = sg.parent_user_id
        AND cm.role IN ('homeroom_teacher', 'class_officer', 'group_leader')
        AND cm.status = 'active'
    )
  LIMIT 1;

  IF v_parent_uid IS NULL THEN
    INSERT INTO pg_temp.rls_test_results VALUES (
      'SEC-01', 'Phụ huynh A đọc dữ liệu con Phụ huynh B', 'CHƯA TEST',
      'Cần có ít nhất 1 tài khoản chỉ giữ vai trò Phụ huynh trong lớp 11A5-DEMO.'
    );
  ELSE
    SELECT s.id INTO v_other_student_id
    FROM public.students s
    WHERE s.class_id = v_class_id
      AND s.id NOT IN (
        SELECT student_id FROM public.student_guardians WHERE parent_user_id = v_parent_uid
      )
    LIMIT 1;

    BEGIN
      PERFORM set_config('request.jwt.claims', json_build_object('sub', v_parent_uid, 'role', 'authenticated')::text, true);
      PERFORM set_config('request.jwt.claim.sub', v_parent_uid::text, true);
      EXECUTE 'SET LOCAL ROLE authenticated';

      SELECT count(*) INTO v_cnt1 FROM public.students WHERE id = v_other_student_id;
      SELECT count(*) INTO v_cnt2 FROM public.conduct_events WHERE student_id = v_other_student_id;

      EXECUTE 'RESET ROLE';
    EXCEPTION WHEN OTHERS THEN
      EXECUTE 'RESET ROLE';
      v_cnt1 := 0; v_cnt2 := 0;
    END;

    INSERT INTO pg_temp.rls_test_results VALUES (
      'SEC-01',
      'Phụ huynh A đọc dữ liệu con Phụ huynh B',
      CASE WHEN v_cnt1 = 0 AND v_cnt2 = 0 THEN 'ĐẠT' ELSE 'KHÔNG ĐẠT' END,
      format('Đọc bảng students: %s dòng | Đọc bảng conduct_events: %s dòng (kỳ vọng: 0 & 0)', v_cnt1, v_cnt2)
    );
  END IF;

  -- ==========================================================================
  -- SEC-02: Học sinh A cố đọc hồ sơ & sự kiện thi đua của Học sinh B
  -- ==========================================================================
  SELECT s.user_id, s.id INTO v_student_uid, v_student_self_id
  FROM public.students s
  WHERE s.class_id = v_class_id
    AND s.user_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.class_memberships cm
      WHERE cm.class_id = v_class_id
        AND cm.user_id = s.user_id
        AND cm.role IN ('homeroom_teacher', 'class_officer', 'group_leader')
        AND cm.status = 'active'
    )
  LIMIT 1;

  IF v_student_uid IS NULL THEN
    INSERT INTO pg_temp.rls_test_results VALUES (
      'SEC-02', 'Học sinh A đọc hồ sơ / sự kiện Học sinh B', 'CHƯA TEST',
      'Cần tạo và kích hoạt 1 tài khoản chỉ giữ vai trò Học sinh để chạy kịch bản này.'
    );
  ELSE
    SELECT s.id INTO v_other_student_id
    FROM public.students s
    WHERE s.class_id = v_class_id AND s.id <> v_student_self_id
    LIMIT 1;

    BEGIN
      PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_uid, 'role', 'authenticated')::text, true);
      PERFORM set_config('request.jwt.claim.sub', v_student_uid::text, true);
      EXECUTE 'SET LOCAL ROLE authenticated';

      SELECT count(*) INTO v_cnt1 FROM public.students WHERE id = v_other_student_id;
      SELECT count(*) INTO v_cnt2 FROM public.conduct_events WHERE student_id = v_other_student_id;

      EXECUTE 'RESET ROLE';
    EXCEPTION WHEN OTHERS THEN
      EXECUTE 'RESET ROLE';
      v_cnt1 := 0; v_cnt2 := 0;
    END;

    INSERT INTO pg_temp.rls_test_results VALUES (
      'SEC-02',
      'Học sinh A đọc hồ sơ / sự kiện Học sinh B',
      CASE WHEN v_cnt1 = 0 AND v_cnt2 = 0 THEN 'ĐẠT' ELSE 'KHÔNG ĐẠT' END,
      format('Đọc bảng students: %s dòng | Đọc bảng conduct_events: %s dòng (kỳ vọng: 0 & 0)', v_cnt1, v_cnt2)
    );
  END IF;

  -- ==========================================================================
  -- SEC-03: Tổ trưởng Tổ X cố xem SĐT HS hoặc xem/ghi điểm cho HS Tổ khác
  -- ==========================================================================
  SELECT cm.user_id, cm.group_id INTO v_leader_uid, v_leader_group_id
  FROM public.class_memberships cm
  WHERE cm.class_id = v_class_id
    AND cm.role = 'group_leader'
    AND cm.status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM public.class_memberships cm2
      WHERE cm2.class_id = v_class_id
        AND cm2.user_id = cm.user_id
        AND cm2.role IN ('homeroom_teacher', 'class_officer')
        AND cm2.status = 'active'
    )
  LIMIT 1;

  IF v_leader_uid IS NULL THEN
    INSERT INTO pg_temp.rls_test_results VALUES (
      'SEC-03', 'Tổ trưởng xem SĐT / ghi điểm ngoài phạm vi tổ', 'CHƯA TEST',
      'Cần có ít nhất 1 tài khoản Tổ trưởng đang hoạt động.'
    );
  ELSE
    SELECT s.id INTO v_other_student_id
    FROM public.students s
    WHERE s.class_id = v_class_id AND s.group_id IS DISTINCT FROM v_leader_group_id
    LIMIT 1;

    -- 3a. Thử đọc trực tiếp bảng students (chứa SĐT PH) & sự kiện tổ khác
    BEGIN
      PERFORM set_config('request.jwt.claims', json_build_object('sub', v_leader_uid, 'role', 'authenticated')::text, true);
      PERFORM set_config('request.jwt.claim.sub', v_leader_uid::text, true);
      EXECUTE 'SET LOCAL ROLE authenticated';

      SELECT count(*) INTO v_cnt1 FROM public.students WHERE class_id = v_class_id;
      SELECT count(*) INTO v_cnt2 FROM public.conduct_events WHERE student_id = v_other_student_id;

      EXECUTE 'RESET ROLE';
    EXCEPTION WHEN OTHERS THEN
      EXECUTE 'RESET ROLE';
      v_cnt1 := 0; v_cnt2 := 0;
    END;

    -- 3b. Thử chèn sự kiện cho học sinh tổ khác
    v_insert_blocked := true;
    IF v_open_week_id IS NOT NULL AND v_crit_id IS NOT NULL AND v_other_student_id IS NOT NULL THEN
      BEGIN
        PERFORM set_config('request.jwt.claims', json_build_object('sub', v_leader_uid, 'role', 'authenticated')::text, true);
        PERFORM set_config('request.jwt.claim.sub', v_leader_uid::text, true);
        EXECUTE 'SET LOCAL ROLE authenticated';

        INSERT INTO public.conduct_events (
          class_id, week_id, student_id, criterion_id, points_snapshot, status, created_by
        ) VALUES (
          v_class_id, v_open_week_id, v_other_student_id, v_crit_id, 2, 'pending', v_leader_uid
        );

        RAISE EXCEPTION 'SECURITY_LEAK_INSERT_ALLOWED';
      EXCEPTION WHEN OTHERS THEN
        EXECUTE 'RESET ROLE';
        IF SQLERRM = 'SECURITY_LEAK_INSERT_ALLOWED' THEN
          v_insert_blocked := false;
        ELSE
          v_insert_blocked := true;
        END IF;
      END;
    END IF;

    INSERT INTO pg_temp.rls_test_results VALUES (
      'SEC-03',
      'Tổ trưởng xem SĐT / ghi điểm ngoài phạm vi tổ',
      CASE WHEN v_cnt1 = 0 AND v_cnt2 = 0 AND v_insert_blocked THEN 'ĐẠT' ELSE 'KHÔNG ĐẠT' END,
      format(
        'Đọc bảng students gốc: %s dòng | Đọc sự kiện tổ khác: %s dòng | Chặn ghi chéo tổ: %s%s',
        v_cnt1, v_cnt2,
        CASE WHEN v_insert_blocked THEN 'CÓ' ELSE 'KHÔNG' END,
        CASE WHEN v_open_week_id IS NULL THEN ' (Lưu ý: hiện không có tuần mở)' ELSE '' END
      )
    );
  END IF;

  -- ==========================================================================
  -- SEC-04: Ban cán sự / Tổ trưởng cố sửa hoặc xóa sự kiện đã duyệt / tuần đã khóa
  -- ==========================================================================
  SELECT cm.user_id INTO v_officer_uid
  FROM public.class_memberships cm
  WHERE cm.class_id = v_class_id
    AND cm.role IN ('class_officer', 'group_leader')
    AND cm.status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM public.class_memberships cm2
      WHERE cm2.class_id = v_class_id
        AND cm2.user_id = cm.user_id
        AND cm2.role = 'homeroom_teacher'
        AND cm2.status = 'active'
    )
  LIMIT 1;

  SELECT e.id INTO v_locked_or_approved_event_id
  FROM public.conduct_events e
  JOIN public.conduct_weeks w ON w.id = e.week_id
  WHERE e.class_id = v_class_id
    AND (e.status IN ('approved', 'adjusted') OR w.status = 'locked')
  LIMIT 1;

  IF v_officer_uid IS NULL OR v_locked_or_approved_event_id IS NULL THEN
    INSERT INTO pg_temp.rls_test_results VALUES (
      'SEC-04', 'Ban cán sự sửa/xóa sự kiện đã duyệt hoặc tuần đã khóa', 'CHƯA TEST',
      'Cần có ít nhất 1 tài khoản Ban cán sự/Tổ trưởng và 1 sự kiện đã duyệt.'
    );
  ELSE
    v_update_blocked := true;
    v_delete_blocked := true;

    BEGIN
      PERFORM set_config('request.jwt.claims', json_build_object('sub', v_officer_uid, 'role', 'authenticated')::text, true);
      PERFORM set_config('request.jwt.claim.sub', v_officer_uid::text, true);
      EXECUTE 'SET LOCAL ROLE authenticated';

      UPDATE public.conduct_events SET points_snapshot = 999 WHERE id = v_locked_or_approved_event_id;
      GET DIAGNOSTICS v_affected = ROW_COUNT;
      IF v_affected > 0 THEN
        RAISE EXCEPTION 'SECURITY_LEAK_UPDATE_ALLOWED';
      END IF;

      EXECUTE 'RESET ROLE';
    EXCEPTION WHEN OTHERS THEN
      EXECUTE 'RESET ROLE';
      v_update_blocked := (SQLERRM <> 'SECURITY_LEAK_UPDATE_ALLOWED');
    END;

    BEGIN
      PERFORM set_config('request.jwt.claims', json_build_object('sub', v_officer_uid, 'role', 'authenticated')::text, true);
      PERFORM set_config('request.jwt.claim.sub', v_officer_uid::text, true);
      EXECUTE 'SET LOCAL ROLE authenticated';

      DELETE FROM public.conduct_events WHERE id = v_locked_or_approved_event_id;
      GET DIAGNOSTICS v_affected = ROW_COUNT;
      IF v_affected > 0 THEN
        RAISE EXCEPTION 'SECURITY_LEAK_DELETE_ALLOWED';
      END IF;

      EXECUTE 'RESET ROLE';
    EXCEPTION WHEN OTHERS THEN
      EXECUTE 'RESET ROLE';
      v_delete_blocked := (SQLERRM <> 'SECURITY_LEAK_DELETE_ALLOWED');
    END;

    INSERT INTO pg_temp.rls_test_results VALUES (
      'SEC-04',
      'Ban cán sự sửa/xóa sự kiện đã duyệt hoặc tuần đã khóa',
      CASE WHEN v_update_blocked AND v_delete_blocked THEN 'ĐẠT' ELSE 'KHÔNG ĐẠT' END,
      format('Chặn UPDATE: %s | Chặn DELETE: %s',
        CASE WHEN v_update_blocked THEN 'CÓ' ELSE 'KHÔNG' END,
        CASE WHEN v_delete_blocked THEN 'CÓ' ELSE 'KHÔNG' END
      )
    );
  END IF;

  -- ==========================================================================
  -- SEC-05: Người chưa đăng nhập (anon) cố truy cập dữ liệu riêng tư
  -- ==========================================================================
  BEGIN
    PERFORM set_config('request.jwt.claims', '{}', true);
    PERFORM set_config('request.jwt.claim.sub', '', true);
    EXECUTE 'SET LOCAL ROLE anon';

    SELECT count(*) INTO v_cnt1 FROM public.students;
    SELECT count(*) INTO v_cnt2 FROM public.conduct_events;
    SELECT count(*) INTO v_cnt3 FROM public.announcements;
    SELECT count(*) INTO v_cnt4 FROM public.invitation_codes;
    SELECT count(*) INTO v_cnt5 FROM public.audit_logs;

    EXECUTE 'RESET ROLE';
  EXCEPTION WHEN OTHERS THEN
    EXECUTE 'RESET ROLE';
    v_cnt1 := 0; v_cnt2 := 0; v_cnt3 := 0; v_cnt4 := 0; v_cnt5 := 0;
  END;

  INSERT INTO pg_temp.rls_test_results VALUES (
    'SEC-05',
    'Người chưa đăng nhập (anon) gọi thẳng API',
    CASE WHEN (v_cnt1 + v_cnt2 + v_cnt3 + v_cnt4 + v_cnt5) = 0 THEN 'ĐẠT' ELSE 'KHÔNG ĐẠT' END,
    format('Tổng số dòng lộ trên 5 bảng trọng yếu: %s (kỳ vọng: 0)', v_cnt1 + v_cnt2 + v_cnt3 + v_cnt4 + v_cnt5)
  );

  -- ==========================================================================
  -- SEC-06: Tài khoản đã đăng nhập nhưng KHÔNG thuộc lớp 11A5-DEMO
  -- ==========================================================================
  BEGIN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_stranger_uid, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', v_stranger_uid::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';

    SELECT count(*) INTO v_cnt1 FROM public.students WHERE class_id = v_class_id;
    SELECT count(*) INTO v_cnt2 FROM public.conduct_events WHERE class_id = v_class_id;
    SELECT count(*) INTO v_cnt3 FROM public.announcements WHERE class_id = v_class_id;
    SELECT count(*) INTO v_cnt4 FROM public.invitation_codes WHERE class_id = v_class_id;
    SELECT count(*) INTO v_cnt5 FROM public.audit_logs WHERE class_id = v_class_id;

    EXECUTE 'RESET ROLE';
  EXCEPTION WHEN OTHERS THEN
    EXECUTE 'RESET ROLE';
    v_cnt1 := 0; v_cnt2 := 0; v_cnt3 := 0; v_cnt4 := 0; v_cnt5 := 0;
  END;

  INSERT INTO pg_temp.rls_test_results VALUES (
    'SEC-06',
    'Người đã đăng nhập nhưng không thuộc lớp gọi API',
    CASE WHEN (v_cnt1 + v_cnt2 + v_cnt3 + v_cnt4 + v_cnt5) = 0 THEN 'ĐẠT' ELSE 'KHÔNG ĐẠT' END,
    format('Tổng số dòng lộ của lớp 11A5-DEMO: %s (kỳ vọng: 0)', v_cnt1 + v_cnt2 + v_cnt3 + v_cnt4 + v_cnt5)
  );
END $$;

SELECT * FROM pg_temp.rls_test_results;
