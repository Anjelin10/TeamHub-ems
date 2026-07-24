-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Companies Table (Base for multi-tenancy)
CREATE TABLE IF NOT EXISTS public.companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) UNIQUE NOT NULL,
    address TEXT,
    company_type VARCHAR(100),
    employee_count INT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Profiles Table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255),
    role VARCHAR(50) CHECK (role IN ('admin', 'tl', 'employee')) DEFAULT 'employee',
    tl_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT true,
    avatar_url TEXT,
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Employees Table (additional employee-specific details)
CREATE TABLE IF NOT EXISTS public.employees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
    employee_code VARCHAR(100) UNIQUE,
    department VARCHAR(100),
    designation VARCHAR(100),
    joining_date DATE,
    status VARCHAR(50) CHECK (status IN ('active', 'inactive', 'on_leave')) DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Projects Table (Used for Tasks/Worksheets in frontend)
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type VARCHAR(50) DEFAULT 'project',
    status VARCHAR(50) DEFAULT 'New',
    priority VARCHAR(50) DEFAULT 'Normal',
    parent_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    start_date DATE,
    due_date DATE,
    estimated_hours DECIMAL,
    accountable_person UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Notifications Table
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT false,
    type VARCHAR(50) DEFAULT 'system',
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Time Logs Table
CREATE TABLE IF NOT EXISTS public.time_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    hours DECIMAL(5,2) NOT NULL,
    activity VARCHAR(100),
    comment TEXT,
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Attendance Table
CREATE TABLE IF NOT EXISTS public.attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    date DATE NOT NULL,
    clock_in TIMESTAMP WITH TIME ZONE,
    clock_out TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) DEFAULT 'present',
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. Leaves Table
CREATE TABLE IF NOT EXISTS public.leaves (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    tl_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(50) CHECK (status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ENABLE ROW LEVEL SECURITY
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaves ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------------------
-- ADD MISSING COLUMNS (Ensures idempotency for existing tables)
-- -----------------------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.time_logs ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.leaves ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;


-- -----------------------------------------------------------------------------------------
-- FUNCTIONS & TRIGGERS
-- -----------------------------------------------------------------------------------------

-- Function to get the current user's company_id (SECURITY DEFINER bypasses RLS)
CREATE OR REPLACE FUNCTION get_my_company_id()
RETURNS UUID AS $$
    SELECT company_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Trigger function to automatically set company_id on new records
CREATE OR REPLACE FUNCTION set_company_id()
RETURNS TRIGGER AS $$
DECLARE
    user_company_id UUID;
BEGIN
    IF NEW.company_id IS NULL THEN
        SELECT company_id INTO user_company_id FROM public.profiles WHERE id = auth.uid();
        NEW.company_id := user_company_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Apply multi-tenant triggers
DROP TRIGGER IF EXISTS set_projects_company_id ON public.projects;
CREATE TRIGGER set_projects_company_id BEFORE INSERT ON public.projects FOR EACH ROW EXECUTE FUNCTION set_company_id();

DROP TRIGGER IF EXISTS set_time_logs_company_id ON public.time_logs;
CREATE TRIGGER set_time_logs_company_id BEFORE INSERT ON public.time_logs FOR EACH ROW EXECUTE FUNCTION set_company_id();

DROP TRIGGER IF EXISTS set_attendance_company_id ON public.attendance;
CREATE TRIGGER set_attendance_company_id BEFORE INSERT ON public.attendance FOR EACH ROW EXECUTE FUNCTION set_company_id();

DROP TRIGGER IF EXISTS set_leaves_company_id ON public.leaves;
CREATE TRIGGER set_leaves_company_id BEFORE INSERT ON public.leaves FOR EACH ROW EXECUTE FUNCTION set_company_id();

DROP TRIGGER IF EXISTS set_notifications_company_id ON public.notifications;
CREATE TRIGGER set_notifications_company_id BEFORE INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION set_company_id();

-- Modified At triggers
CREATE OR REPLACE FUNCTION update_modified_column()   
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;   
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_profiles_modtime ON public.profiles;
CREATE TRIGGER update_profiles_modtime BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE PROCEDURE update_modified_column();

DROP TRIGGER IF EXISTS update_projects_modtime ON public.projects;
CREATE TRIGGER update_projects_modtime BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE PROCEDURE update_modified_column();

-- -----------------------------------------------------------------------------------------
-- CLEAN UP OLD POLICIES (Idempotency Step)
-- -----------------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile." ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;

DROP POLICY IF EXISTS "Employees are viewable by everyone." ON public.employees;
DROP POLICY IF EXISTS "Only admins can insert/update employees." ON public.employees;

DROP POLICY IF EXISTS "Projects viewable by assignee or assigner or admin." ON public.projects;
DROP POLICY IF EXISTS "Projects can be created by anyone." ON public.projects;
DROP POLICY IF EXISTS "Projects can be updated by assignee or assigner or admin." ON public.projects;
DROP POLICY IF EXISTS "Projects viewable by same company" ON public.projects;
DROP POLICY IF EXISTS "Projects updatable by same company" ON public.projects;
DROP POLICY IF EXISTS "Projects deletable by same company" ON public.projects;
DROP POLICY IF EXISTS "Projects insertable by self" ON public.projects;

DROP POLICY IF EXISTS "Users can view their own notifications." ON public.notifications;
DROP POLICY IF EXISTS "Users can update their own notifications (e.g., mark as read)." ON public.notifications;
DROP POLICY IF EXISTS "System/Admins can insert notifications." ON public.notifications;

DROP POLICY IF EXISTS "Time logs viewable by self or admin or tl" ON public.time_logs;
DROP POLICY IF EXISTS "Time logs insertable by self" ON public.time_logs;
DROP POLICY IF EXISTS "Time logs updatable by self" ON public.time_logs;
DROP POLICY IF EXISTS "Time logs viewable by same company" ON public.time_logs;
DROP POLICY IF EXISTS "Time logs deletable by same company" ON public.time_logs;

DROP POLICY IF EXISTS "Attendance viewable by self or admin or tl" ON public.attendance;
DROP POLICY IF EXISTS "Attendance insertable by self" ON public.attendance;
DROP POLICY IF EXISTS "Attendance updatable by self" ON public.attendance;
DROP POLICY IF EXISTS "Attendance viewable by same company" ON public.attendance;

DROP POLICY IF EXISTS "Leaves viewable by self or admin or tl" ON public.leaves;
DROP POLICY IF EXISTS "Leaves insertable by self" ON public.leaves;
DROP POLICY IF EXISTS "Leaves updatable by tl or admin" ON public.leaves;
DROP POLICY IF EXISTS "Leaves viewable by same company" ON public.leaves;

DROP POLICY IF EXISTS "Companies are viewable by everyone." ON public.companies;
DROP POLICY IF EXISTS "Companies can be inserted by anyone." ON public.companies;

-- -----------------------------------------------------------------------------------------
-- CREATE NEW MULTI-TENANT STRICT POLICIES
-- -----------------------------------------------------------------------------------------

-- Companies
DROP POLICY IF EXISTS "Companies are viewable by everyone." ON public.companies;
CREATE POLICY "Companies are viewable by everyone." ON public.companies FOR SELECT USING (true);
DROP POLICY IF EXISTS "Companies can be inserted by anyone." ON public.companies;
CREATE POLICY "Companies can be inserted by anyone." ON public.companies FOR INSERT WITH CHECK (true);

-- Profiles
DROP POLICY IF EXISTS "Profiles viewable by same company" ON public.profiles;
CREATE POLICY "Profiles viewable by same company" ON public.profiles FOR SELECT USING (company_id = get_my_company_id() OR id = auth.uid());
DROP POLICY IF EXISTS "Profiles insertable by self" ON public.profiles;
CREATE POLICY "Profiles insertable by self" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Profiles updatable by self" ON public.profiles;
CREATE POLICY "Profiles updatable by self" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Projects
DROP POLICY IF EXISTS "Projects viewable by same company" ON public.projects;
CREATE POLICY "Projects viewable by same company" ON public.projects FOR SELECT USING (company_id = get_my_company_id());
DROP POLICY IF EXISTS "Projects updatable by same company" ON public.projects;
CREATE POLICY "Projects updatable by same company" ON public.projects FOR UPDATE USING (company_id = get_my_company_id());
DROP POLICY IF EXISTS "Projects deletable by same company" ON public.projects;
CREATE POLICY "Projects deletable by same company" ON public.projects FOR DELETE USING (company_id = get_my_company_id());
DROP POLICY IF EXISTS "Projects insertable by self" ON public.projects;
CREATE POLICY "Projects insertable by self" ON public.projects FOR INSERT WITH CHECK (true);

-- Time Logs
DROP POLICY IF EXISTS "Time logs viewable by same company" ON public.time_logs;
CREATE POLICY "Time logs viewable by same company" ON public.time_logs FOR SELECT USING (company_id = get_my_company_id());
DROP POLICY IF EXISTS "Time logs deletable by same company" ON public.time_logs;
CREATE POLICY "Time logs deletable by same company" ON public.time_logs FOR DELETE USING (company_id = get_my_company_id());
DROP POLICY IF EXISTS "Time logs insertable by self" ON public.time_logs;
CREATE POLICY "Time logs insertable by self" ON public.time_logs FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Time logs updatable by self" ON public.time_logs;
CREATE POLICY "Time logs updatable by self" ON public.time_logs FOR UPDATE USING (company_id = get_my_company_id());

-- Attendance
DROP POLICY IF EXISTS "Attendance viewable by same company" ON public.attendance;
CREATE POLICY "Attendance viewable by same company" ON public.attendance FOR SELECT USING (company_id = get_my_company_id());
DROP POLICY IF EXISTS "Attendance insertable by self" ON public.attendance;
CREATE POLICY "Attendance insertable by self" ON public.attendance FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Attendance updatable by same company" ON public.attendance;
CREATE POLICY "Attendance updatable by same company" ON public.attendance FOR UPDATE USING (company_id = get_my_company_id());

-- Leaves
DROP POLICY IF EXISTS "Leaves viewable by same company" ON public.leaves;
CREATE POLICY "Leaves viewable by same company" ON public.leaves FOR SELECT USING (company_id = get_my_company_id());
DROP POLICY IF EXISTS "Leaves insertable by self" ON public.leaves;
CREATE POLICY "Leaves insertable by self" ON public.leaves FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Leaves updatable by same company" ON public.leaves;
CREATE POLICY "Leaves updatable by same company" ON public.leaves FOR UPDATE USING (company_id = get_my_company_id());

-- Notifications
DROP POLICY IF EXISTS "Notifications viewable by same company" ON public.notifications;
CREATE POLICY "Notifications viewable by same company" ON public.notifications FOR SELECT USING (company_id = get_my_company_id());
DROP POLICY IF EXISTS "Notifications updatable by same company" ON public.notifications;
CREATE POLICY "Notifications updatable by same company" ON public.notifications FOR UPDATE USING (company_id = get_my_company_id());
DROP POLICY IF EXISTS "Notifications insertable by self" ON public.notifications;
CREATE POLICY "Notifications insertable by self" ON public.notifications FOR INSERT WITH CHECK (true);

-- Employees
DROP POLICY IF EXISTS "Employees viewable by same company" ON public.employees;
CREATE POLICY "Employees viewable by same company" ON public.employees FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = public.employees.profile_id AND p.company_id = get_my_company_id())
);
DROP POLICY IF EXISTS "Employees insertable by self" ON public.employees;
CREATE POLICY "Employees insertable by self" ON public.employees FOR INSERT WITH CHECK (auth.uid() = profile_id);
DROP POLICY IF EXISTS "Employees updatable by self" ON public.employees;
CREATE POLICY "Employees updatable by self" ON public.employees FOR UPDATE USING (auth.uid() = profile_id);
