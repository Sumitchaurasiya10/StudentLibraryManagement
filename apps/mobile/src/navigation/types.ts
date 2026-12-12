export type AuthStackParamList = {
  Login: undefined;
  ForgotPassword: { initialEmail?: string } | undefined;
};

export type AppTabParamList = {
  Home: undefined;
  Attendance: undefined;
  SeatLayout: undefined;
};

export type AccountSectionKey =
  | 'profile'
  | 'catalog'
  | 'payments'
  | 'leaves'
  | 'timeline'
  | 'complaints'
  | 'settings'
  | 'about';

export type AppStackParamList = {
  MainTabs: { screen?: keyof AppTabParamList } | undefined;
  Notifications: undefined;
  Profile: { initialSection?: AccountSectionKey } | undefined;
  AccountSection: { section: AccountSectionKey; title: string };
  RenewMembership: { initialPlanId?: string } | undefined;
};
