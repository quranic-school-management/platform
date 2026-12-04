-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.users (
  id uuid NOT NULL,
  username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9._-]+$'::text),
  full_name text NOT NULL,
  role USER-DEFINED NOT NULL,
  must_change_password boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  deleted_at timestamp with time zone,
  date_of_birth date,
  CONSTRAINT users_pkey PRIMARY KEY (id),
  CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.halaqat (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  deleted_at timestamp with time zone,
  CONSTRAINT halaqat_pkey PRIMARY KEY (id),
  CONSTRAINT halaqat_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id)
);
CREATE TABLE public.halaqa_teachers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  halaqa_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  teacher_role USER-DEFINED NOT NULL DEFAULT 'teacher'::user_role CHECK (teacher_role = 'teacher'::user_role),
  assigned_at timestamp with time zone NOT NULL DEFAULT now(),
  removed_at timestamp with time zone,
  CONSTRAINT halaqa_teachers_pkey PRIMARY KEY (id),
  CONSTRAINT halaqa_teachers_halaqa_id_fkey FOREIGN KEY (halaqa_id) REFERENCES public.halaqat(id),
  CONSTRAINT halaqa_teachers_teacher_fk FOREIGN KEY (teacher_id) REFERENCES public.users(id),
  CONSTRAINT halaqa_teachers_teacher_fk FOREIGN KEY (teacher_role) REFERENCES public.users(role)
);
CREATE TABLE public.halaqa_students (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  halaqa_id uuid NOT NULL,
  student_id uuid NOT NULL,
  student_role USER-DEFINED NOT NULL DEFAULT 'student'::user_role CHECK (student_role = 'student'::user_role),
  enrolled_at timestamp with time zone NOT NULL DEFAULT now(),
  left_at timestamp with time zone,
  CONSTRAINT halaqa_students_pkey PRIMARY KEY (id),
  CONSTRAINT halaqa_students_halaqa_id_fkey FOREIGN KEY (halaqa_id) REFERENCES public.halaqat(id),
  CONSTRAINT halaqa_students_student_fk FOREIGN KEY (student_id) REFERENCES public.users(id),
  CONSTRAINT halaqa_students_student_fk FOREIGN KEY (student_role) REFERENCES public.users(role)
);
CREATE TABLE public.sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  halaqa_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  teacher_role USER-DEFINED NOT NULL DEFAULT 'teacher'::user_role CHECK (teacher_role = 'teacher'::user_role),
  status USER-DEFINED NOT NULL DEFAULT 'active'::session_status,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  ended_at timestamp with time zone,
  closed_by uuid,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  deleted_at timestamp with time zone,
  CONSTRAINT sessions_pkey PRIMARY KEY (id),
  CONSTRAINT sessions_halaqa_id_fkey FOREIGN KEY (halaqa_id) REFERENCES public.halaqat(id),
  CONSTRAINT sessions_closed_by_fkey FOREIGN KEY (closed_by) REFERENCES public.users(id),
  CONSTRAINT sessions_teacher_fk FOREIGN KEY (teacher_id) REFERENCES public.users(id),
  CONSTRAINT sessions_teacher_fk FOREIGN KEY (teacher_role) REFERENCES public.users(role)
);
CREATE TABLE public.student_attendance (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL,
  student_id uuid NOT NULL,
  student_role USER-DEFINED NOT NULL DEFAULT 'student'::user_role CHECK (student_role = 'student'::user_role),
  status USER-DEFINED NOT NULL DEFAULT 'not_recorded'::attendance_status,
  marked_at timestamp with time zone,
  marked_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT student_attendance_pkey PRIMARY KEY (id),
  CONSTRAINT student_attendance_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id),
  CONSTRAINT student_attendance_marked_by_fkey FOREIGN KEY (marked_by) REFERENCES public.users(id),
  CONSTRAINT student_attendance_student_fk FOREIGN KEY (student_id) REFERENCES public.users(id),
  CONSTRAINT student_attendance_student_fk FOREIGN KEY (student_role) REFERENCES public.users(role)
);
CREATE TABLE public.teacher_attendance (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL,
  teacher_role USER-DEFINED NOT NULL DEFAULT 'teacher'::user_role CHECK (teacher_role = 'teacher'::user_role),
  attendance_date date NOT NULL DEFAULT CURRENT_DATE,
  status USER-DEFINED NOT NULL DEFAULT 'not_recorded'::attendance_status,
  session_id uuid,
  marked_by uuid,
  note text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT teacher_attendance_pkey PRIMARY KEY (id),
  CONSTRAINT teacher_attendance_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id),
  CONSTRAINT teacher_attendance_marked_by_fkey FOREIGN KEY (marked_by) REFERENCES public.users(id),
  CONSTRAINT teacher_attendance_teacher_fk FOREIGN KEY (teacher_id) REFERENCES public.users(id),
  CONSTRAINT teacher_attendance_teacher_fk FOREIGN KEY (teacher_role) REFERENCES public.users(role)
);
CREATE TABLE public.surahs (
  number smallint NOT NULL CHECK (number >= 1 AND number <= 114),
  name_ar text NOT NULL,
  name_en text,
  ayah_count smallint NOT NULL CHECK (ayah_count > 0),
  CONSTRAINT surahs_pkey PRIMARY KEY (number)
);
CREATE TABLE public.ayahs (
  surah_number smallint NOT NULL,
  ayah_number smallint NOT NULL CHECK (ayah_number >= 1),
  juz smallint CHECK (juz IS NULL OR juz >= 1 AND juz <= 30),
  page smallint CHECK (page IS NULL OR page >= 1 AND page <= 604),
  CONSTRAINT ayahs_pkey PRIMARY KEY (surah_number, ayah_number),
  CONSTRAINT ayahs_surah_number_fkey FOREIGN KEY (surah_number) REFERENCES public.surahs(number)
);
CREATE TABLE public.recitation_entries (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL,
  student_id uuid NOT NULL,
  student_role USER-DEFINED NOT NULL DEFAULT 'student'::user_role CHECK (student_role = 'student'::user_role),
  entry_type USER-DEFINED NOT NULL,
  surah_number smallint NOT NULL,
  from_ayah smallint NOT NULL,
  to_ayah smallint NOT NULL,
  recorded_by uuid,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  deleted_at timestamp with time zone,
  CONSTRAINT recitation_entries_pkey PRIMARY KEY (id),
  CONSTRAINT recitation_entries_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id),
  CONSTRAINT recitation_entries_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.users(id),
  CONSTRAINT recitation_student_fk FOREIGN KEY (student_id) REFERENCES public.users(id),
  CONSTRAINT recitation_student_fk FOREIGN KEY (student_role) REFERENCES public.users(role),
  CONSTRAINT recitation_from_ayah_fk FOREIGN KEY (surah_number) REFERENCES public.ayahs(surah_number),
  CONSTRAINT recitation_from_ayah_fk FOREIGN KEY (from_ayah) REFERENCES public.ayahs(ayah_number),
  CONSTRAINT recitation_to_ayah_fk FOREIGN KEY (surah_number) REFERENCES public.ayahs(surah_number),
  CONSTRAINT recitation_to_ayah_fk FOREIGN KEY (to_ayah) REFERENCES public.ayahs(ayah_number)
);