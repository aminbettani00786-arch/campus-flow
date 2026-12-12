import {
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  Receipt,
  ShieldCheck,
  Users,
} from 'lucide-react';

export const ROUTE_TITLES = {
  '/login': 'Sign In | CampusFlow',
  '/verify-challan': 'Verify Challan | CampusFlow',
  '/student/dashboard': 'Student Dashboard | CampusFlow',
  '/student/courses': 'Courses & Registration | CampusFlow',
  '/student/exams': 'Exams & Quizzes | CampusFlow',
  '/student/results': 'Results & CGPA | CampusFlow',
  '/student/fees': 'Fee Challan | CampusFlow',
  '/admin/dashboard': 'Admin Dashboard | CampusFlow',
  '/admin/courses': 'Manage Courses | CampusFlow',
  '/admin/challans': 'Challan Management | CampusFlow',
  '/admin/reports': 'Window & Reports | CampusFlow',
  '/admin/exams': 'Exams & Date Sheet | CampusFlow',
  '/admin/results': 'Publish Results | CampusFlow',
  '/admin/students': 'Students Directory | CampusFlow',
};

export const STUDENT_NAV_GROUPS = [
  {
    heading: 'Academic Portal',
    items: [
      { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/student/courses', label: 'Courses & Registration', icon: BookOpen },
      { to: '/student/exams', label: 'Exams & Quizzes', icon: ClipboardCheck },
      { to: '/student/results', label: 'Results & CGPA', icon: Award },
    ],
  },
  {
    heading: 'Finance & Verification',
    items: [
      { to: '/student/fees', label: 'Fee Challan', icon: CreditCard },
      { to: '/verify-challan', label: 'Verify Challan', icon: ShieldCheck },
    ],
  },
];

export const ADMIN_NAV_GROUPS = [
  {
    heading: 'Administration',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/admin/courses', label: 'Manage Courses', icon: BookOpen },
      { to: '/admin/students', label: 'Students Directory', icon: Users },
      { to: '/admin/reports', label: 'Window & Reports', icon: FileSpreadsheet },
    ],
  },
  {
    heading: 'Finance & Assessments',
    items: [
      { to: '/admin/challans', label: 'Challan Management', icon: Receipt },
      { to: '/admin/exams', label: 'Exams & Date Sheet', icon: CalendarClock },
      { to: '/admin/results', label: 'Publish Results', icon: BarChart3 },
      { to: '/verify-challan', label: 'Verify Challan', icon: CheckCircle2 },
    ],
  },
];

export function getBreadcrumbsForPath(pathname, role) {
  const home =
    role === 'admin'
      ? { label: 'Admin Portal', to: '/admin/dashboard' }
      : role === 'student'
        ? { label: 'Student Portal', to: '/student/dashboard' }
        : { label: 'CampusFlow', to: '/login' };

  const labels = {
    '/login': 'Sign In',
    '/verify-challan': 'Verify Challan',
    '/student/dashboard': 'Dashboard',
    '/student/courses': 'Courses & Registration',
    '/student/exams': 'Exams & Quizzes',
    '/student/results': 'Results & CGPA',
    '/student/fees': 'Fee Challan',
    '/admin/dashboard': 'Dashboard',
    '/admin/courses': 'Manage Courses',
    '/admin/challans': 'Challan Management',
    '/admin/reports': 'Window & Reports',
    '/admin/exams': 'Exams & Date Sheet',
    '/admin/results': 'Publish Results',
    '/admin/students': 'Students Directory',
  };

  if (pathname === '/student/dashboard' || pathname === '/admin/dashboard') {
    return [home, { label: 'Overview' }];
  }

  if (pathname.startsWith('/student/exams/')) {
    return [
      home,
      { label: 'Exams & Quizzes', to: '/student/exams' },
      { label: 'Take Exam' },
    ];
  }

  const leaf = labels[pathname];
  if (!leaf) return [home];
  return [home, { label: leaf }];
}

export function getTitleForPath(pathname) {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (pathname === '/') return 'CampusFlow — University Academic & Exam Portal';
  if (pathname.startsWith('/student/exams/')) return 'Take Online Exam | CampusFlow';
  return 'Page Not Found | CampusFlow';
}
