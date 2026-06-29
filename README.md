# TeamHub EMS (Enterprise Management System)

TeamHub is a modern, enterprise-grade Employee Management System designed to handle complex organizational workflows, hierarchical task tracking, and workforce analytics with robust Role-Based Access Control (RBAC).

## 👩‍💻 My Role

- Architected and developed a high-performance frontend using **React.js (Vite)** and **Tailwind CSS**.
- Implemented a complete **Role-Based Access Control (RBAC)** architecture to securely manage visibility and permissions for Admins, Team Leads, and Employees.
- Built a secure, serverless backend using **Supabase (PostgreSQL)**, utilizing strict Row Level Security (RLS) policies for data integrity.
- Designed and built a hierarchical **Work Packages (Kanban/List)** system with parent-child relationships similar to professional enterprise tools (e.g., OpenProject, Jira).
- Developed a comprehensive **Time & Attendance Tracking** module with automated leave requests, dynamic reporting, and performance analytics using **Recharts**.
- Designed a polished, responsive, and dynamic UI/UX featuring **Framer Motion** animations, glassmorphism elements, and a native dark mode.

---

## 🚀 Tech Stack

### Frontend
- **Framework:** React.js (Vite)
- **Styling:** Tailwind CSS
- **Animations:** Framer Motion
- **Data Visualization:** Recharts
- **Icons & UI:** React Icons, React Hook Form
- **Routing:** React Router DOM

### Backend & Database
- **Platform:** Supabase (BaaS)
- **Database:** PostgreSQL
- **Security:** Row Level Security (RLS) & JWT Authentication
- **Storage:** Supabase Storage (for static assets)

---

## ✨ Key Features

- **Strict Role-Based Dashboards:** Isolated management views and specific permissions for Admin, Team Lead, and Employee roles.
- **Hierarchical Work Packages:** Create epics, components, and tasks with parent-child tracking, estimates, and dynamic logged time aggregation.
- **Time & Attendance Tracking:** Daily clock-in/out functionality, automatic overtime calculation, and granular team time-logging against specific work packages.
- **Leave Management:** Complete workflow for employees to request leaves, and for Team Leads / Admins to approve or reject them, automatically reflecting as "Absent" on the attendance records.
- **Dynamic Analytics Dashboard:** Real-time metrics, interactive pie charts for task statuses, and line charts for productivity tracking.
- **Professional UX/UI:** Highly polished interface with dark mode, fluid micro-interactions, responsive sidebars, and customizable data filters.

---

## 🛠️ Setup (Local Development)

### Prerequisites
- Node.js (v18+)
- A Supabase Project (for database and authentication)

### Installation
1. Clone the repository and navigate to the client folder:
   ```bash
   cd client
   npm install
   ```

2. Environment Configuration:
   Create a `.env` file in the `client/` directory and add your Supabase keys:
   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

3. Database Setup:
   Run the provided `supabase_schema.sql` script in your Supabase SQL Editor to instantly create all tables and relationships.

4. Start the Application:
   ```bash
   npm run dev
   ```

### Deployment
The frontend is heavily optimized and ready to be deployed on platforms like **Vercel** or **Netlify**. Ensure environment variables are securely added to the hosting provider's dashboard.

---

## 📄 License
This project is licensed under the MIT License.
