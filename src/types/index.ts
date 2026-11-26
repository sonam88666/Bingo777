export type BetColor = 'green' | 'violet' | 'red';
export type BetSize = 'big' | 'small';

export type GameId = 'wingo' | 'trx_wingo' | 'aviator' | 'k3_dice' | 'wheel' | 'ludo' | 'quiz_battle' | 'dragon_tiger';

export interface UserRecord {
  uid: string;
  phone: string;
  username: string;
  name?: string;
  balance: number;
  wallet?: number;
  vipLevel: number;
  status: 'active' | 'suspended' | 'banned' | 'deactivated' | 'blocked';
  isBanned?: boolean;
  isBlocked?: boolean;
  blockedReason?: string;
  blockedAt?: number;
  createdAt: number;
  lastActive: number;
  isOnline: boolean;
  avatarSeed?: string;
  totalBetsCount: number;
  totalWonAmount: number;
  totalLostAmount: number;
  totalDeposited?: number;
  totalWithdrawn?: number;
  totalDeposit?: number;
  totalWithdraw?: number;
  devices: Record<string, DeviceRecord>;
  boundDeviceId?: string | null;
  lastUsedDeviceId?: string;
  registrationDeviceId?: string;
  deviceName?: string;
  deviceBrand?: string;
  deviceModel?: string;
  role?: 'user' | 'admin' | 'master_admin';
  isAdmin?: boolean;
  referralCode: string;
  referredBy?: string;
  referredByCode?: string;
  referralCount?: number;
  totalReferrals?: number;
  signupBonusStatus: 'pending' | 'credited' | 'not_eligible';
  signupBonusAmount: number;
  signupBonusTxId?: string;
  firstDepositBonusStatus: 'pending' | 'credited' | 'not_eligible';
  firstDepositBonusAmount?: number;
  firstDepositBonusTxId?: string;
  firstDepositApprovedAt?: number;
  dailyBettingActivity?: Record<string, number>;
  lastWheelSpinAt?: number;
  lastCheckInDate?: string;
  checkInDay?: number;
  signupBonusClaimed?: boolean;
  signupBonusPending?: number;
  firstDepositBonusClaimed?: boolean;
  lastLogin?: number;
  updatedAt?: number;
  passwordHash?: string;
}

export interface DeviceRecord {
  deviceId: string;
  deviceName: string;
  browser: string;
  os: string;
  registeredAt: number;
  lastUsedAt: number;
  status: 'pending' | 'approved' | 'rejected';
  approvedAt?: number;
  approvedBy?: string;
  rejectionReason?: string;
  requestedAt?: number;
  deviceModel?: string;
  osVersion?: string;
  screenResolution?: string;
  userAgent?: string;
}

export interface LiveBet {
  betId: string;
  uid: string;
  username: string;
  gameId?: GameId;
  roundPeriod: string;
  gameType: '30s' | '1min' | '3min' | '5min' | 'dragon_tiger';
  betType: 'color' | 'number' | 'size' | 'k3_sum' | 'k3_dice' | '5d_digit' | 'crash_multiplier' | 'dragon_tiger';
  betValue: string; // 'green', 'violet', 'red', '0'...'9', 'big', 'small', 'dragon', 'tie', 'tiger'
  amount: number;
  multiplier: number;
  potentialPayout: number;
  status: 'pending' | 'won' | 'lost';
  actualPayout: number;
  timestamp: number;
}

export type WinGoOverrideType = 'color' | 'size' | 'number' | 'auto';

export interface WinGoOverridePayload {
  targetPeriod: string;
  overrideType: WinGoOverrideType;
  overrideValue: 'green' | 'red' | 'violet' | 'big' | 'small' | number | 'auto' | null;
  updatedAt: number;
}

export interface GameRound {
  period: string; // e.g. "20261013001"
  gameType: '30s' | '1min' | '3min' | '5min';
  startTime: number;
  endTime: number;
  winningNumber: number; // 0 - 9
  winningColor: BetColor[]; // e.g. [green] or [red, violet] (0 is red+violet, 5 is green+violet)
  winningSize: BetSize; // big (5-9) or small (0-4)
  totalBetVolume: number;
  totalPayout: number;
  hash: string;
  isResolved: boolean;
  manualOverrideNumber?: number | null;
  overrideConfig?: WinGoOverridePayload | null;
  blockHash?: string; // For TRX Win Go
}

// Aviator / Crash Game Models
export interface AviatorBet {
  id: string;
  uid: string;
  username: string;
  station?: 1 | 2;
  amount: number;
  cashedOutMultiplier?: number;
  autoCashoutMultiplier?: number;
  payout: number;
  status: 'in_flight' | 'cashed_out' | 'crashed';
  placedAt?: number;
  cashedOutAt?: number;
  txId?: string;
  payoutTxId?: string;
  isBot?: boolean;
  avatarBg?: string;
}

export interface AviatorRound {
  roundId: string;
  roundNumber?: number;
  startTime: number;
  flightStartTime?: number;
  crashTime?: number;
  crashMultiplier: number;
  currentMultiplier?: number;
  status: 'waiting' | 'flying' | 'crashed';
  manualCrashOverride?: number | null;
  serverSeedHash?: string;
  serverSeed?: string;
  clientSeed?: string;
  nonce?: number;
  hmacHash?: string;
  rtp?: number;
  bets: Record<string, AviatorBet>;
}

export interface AviatorEngineConfig {
  enabled: boolean;
  paused: boolean;
  rtpPercent: number; // default 97 (3% house edge)
  minBet: number; // default 50
  maxBet: number; // default 50000
  maxPayoutPerBet?: number; // default 500000
  maxMultiplierCap: number; // default 1000
  waitingDurationMs?: number; // default 5000
  crashedDisplayMs?: number; // default 3500
  allowAutoCashout?: boolean;
  allowDualBets?: boolean;
  enableMultiplayerBots?: boolean;
  clientSeed?: string;
  updatedAt: number;
  updatedBy: string;
  nextCrashOverride?: number | null;
  waitDurationSeconds?: number;
  crashDisplaySeconds?: number;
  provablyFairClientSeed?: string;
  houseEdgePercent?: number;
  instantCrashProbabilityPercent?: number;
  autoCashoutAllowed?: boolean;
  dualBetStationsAllowed?: boolean;
  streakBreakerEnabled?: boolean;
  oneXTrendEnabled?: boolean;
  oneXProbabilityPercent?: number;
  highFlowMaxMultiplier?: number;
  trendWaveMode?: 'AUTO_WAVE' | 'LONG_1X' | 'SHORT_1X' | 'MIX';
  trendSequenceQueue?: number[];
  trendNudgeOffset?: number;
  forceCrashNow?: boolean;
  gameEnabled?: boolean;
}

export type AviatorColorTier = 'BLUE_1X' | 'PURPLE_MID' | 'PINK_HIGH';

export interface AviatorUpcomingTrendNode {
  stepOffset: number; // 1 = next round, 2 = +2 round, etc.
  roundNumber: number;
  predictedMultiplier: number;
  colorTier: AviatorColorTier;
  colorLabel: string;
  numberBandLabel: string;
  activeWave: 'LONG_1X' | 'SHORT_1X' | 'MIX';
  stepInWave: number;
  source: 'OVERRIDE_NEXT' | 'QUEUED_SEQUENCE' | 'STREAK_BREAKER' | 'WAVE_FORECAST';
}

export interface AviatorRoundHistoryItem {
  roundId: string;
  roundNumber?: number;
  crashMultiplier: number;
  serverSeedHash: string;
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  hmacHash: string;
  rtpPercent?: number;
  totalBetVolume?: number;
  totalPayout?: number;
  houseProfit?: number;
  marginPercent?: number;
  betsCount?: number;
  cashedOutCount?: number;
  startedAt?: number;
  crashedAt?: number;
  timestamp?: number;
}

export interface AviatorSimulationReport {
  totalRounds: number;
  rtpPercent: number;
  executionTimeMs: number;
  meanMultiplier: number;
  medianMultiplier: number;
  maxObservedMultiplier: number;
  minObservedMultiplier: number;
  distribution: {
    instantCrash1x: { count: number; percent: number; expectedPercent: number };
    low1_01to1_99x: { count: number; percent: number; expectedPercent: number };
    medium2to9_99x: { count: number; percent: number; expectedPercent: number };
    high10to99_99x: { count: number; percent: number; expectedPercent: number };
    ultra100xPlus: { count: number; percent: number; expectedPercent: number };
  };
  strategyRtpChecks: Array<{
    targetMultiplier: number;
    wins: number;
    winRatePercent: number;
    expectedWinRatePercent: number;
    empiricalRtpPercent: number;
    passed: boolean;
  }>;
  fairnessChecks: {
    cryptographicDeterminismPassed: boolean;
    zeroDuplicateSeedsPassed: boolean;
    independenceFromBetSizePassed: boolean;
    serialCorrelationScore: number;
    serialIndependencePassed: boolean;
    allChecksPassed: boolean;
    failures: string[];
  };
  timestamp: number;
}

// K3 Lotre Dice Game Models
export interface K3Round {
  period: string;
  startTime: number;
  endTime: number;
  dice: [number, number, number]; // 1-6
  sum: number; // 3-18
  size: 'big' | 'small'; // big: 11-18, small: 3-10
  parity: 'odd' | 'even';
  isResolved: boolean;
  manualOverrideDice?: [number, number, number] | null;
}

// 5D Lotre Game Models
export interface FiveDRound {
  period: string;
  startTime: number;
  endTime: number;
  digits: [number, number, number, number, number]; // A, B, C, D, E (0-9)
  sum: number;
  size: 'big' | 'small';
  isResolved: boolean;
  manualOverrideDigits?: [number, number, number, number, number] | null;
}

// Mines Game Model
export interface MinesSession {
  sessionId: string;
  uid: string;
  betAmount: number;
  minesCount: number; // 1 to 24
  gridSize: number; // 25 (5x5)
  mineIndices: number[];
  revealedIndices: number[];
  currentMultiplier: number;
  isGameOver: boolean;
  hasWon: boolean;
  cashedOut: boolean;
  payout: number;
}

export interface DepositRecord {
  id: string;
  uid: string;
  username: string;
  phone: string;
  amount: number; // Credited/Equivalent INR amount in user wallet
  usdtAmount?: number; // If paymentMethod === 'USDT', the amount in USDT ($)
  usdtNetwork?: 'ERC20';
  usdtReceiverAddress?: string;
  paymentMethod: 'UPI' | 'USDT';
  referenceId: string; // 12-Digit UTR or ERC20 Transaction Hash (TXID)
  receiptUrl?: string;
  upiReceiverId?: string; // Which UPI was used (Primary or Secondary Backup)
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: number;
  reviewedAt?: number;
  reviewedBy?: string;
  adminNote?: string;
}

export type TransactionType = 
  | 'deposit' 
  | 'withdrawal' 
  | 'bet_placement' 
  | 'game_payout' 
  | 'gift_code' 
  | 'admin_adjustment'
  | 'signup_bonus'
  | 'first_deposit_bonus'
  | 'referral_bonus'
  | 'mlm_commission';

export interface MlmCommissionEntry {
  id: string;
  earnerUid: string;
  sourceUid: string;
  sourceUsername: string;
  level: 1 | 2 | 3;
  ratePercent: number; // 1.0, 0.5, 0.25
  betTurnover: number;
  commissionAmount: number;
  gameName: string;
  timestamp: number;
  claimed: boolean;
}

export interface MlmMemberNode {
  uid: string;
  username: string;
  phoneMasked: string;
  level: 1 | 2 | 3;
  totalTurnover: number;
  commissionGenerated: number;
  joinedAt: number;
  isActiveToday: boolean;
}

export interface MlmDashboardData {
  referralCode: string;
  unclaimedCommission: number;
  totalClaimedCommission: number;
  lifetimeCommission: number;
  todayCommission: number;
  level1Rate: number; // 1.0%
  level2Rate: number; // 0.5%
  level3Rate: number; // 0.25%
  level1Members: MlmMemberNode[];
  level2Members: MlmMemberNode[];
  level3Members: MlmMemberNode[];
  recentCommissions: MlmCommissionEntry[];
}

export interface ReferralRecord {
  id: string; // e.g. "ref_1729000_1729001"
  referrerUid: string;
  referrerUsername: string;
  referredUid: string;
  referredUsername: string;
  referredPhone: string;
  referralCode?: string;
  registeredAt: number;
  firstDepositApprovedAt?: number;
  firstDepositAmount?: number;
  qualifyingDaysCompleted: number; // 0 to 10
  dailyTurnover: Record<string, number>; // "YYYY-MM-DD" -> total settled bets
  status: 'pending_deposit' | 'activity_in_progress' | 'eligible' | 'credited' | 'rejected';
  bonusAmount: number; // ₹120
  creditedAt?: number;
  transactionId?: string;
  rejectionReason?: string;
}

export interface ReferralHistoryEntry {
  referral: ReferralRecord;
  tier: 1 | 2 | 3;
  referrerUid: string;
  referrerUsername: string;
  referrerPhone: string;
  referrerCode: string;
  referredUid: string;
  referredUsername: string;
  referredPhone: string;
  registeredAt: number;
  hasDeposited: boolean;
  depositCount: number;
  totalDepositedAmount: number;
  pendingDepositAmount: number;
  firstDepositAmount: number;
  firstDepositAt?: number;
  lastDepositAt?: number;
  totalTurnover: number;
  qualifyingDaysCompleted: number;
  directBonusStatus: ReferralRecord['status'];
  directBonusAmount: number;
  pendingDirectBonus: number;
  creditedDirectBonus: number;
  mlmUnclaimedCommission: number;
  mlmClaimedCommission: number;
  mlmTotalCommission: number;
  pendingCommissionTotal: number;
  paidCommissionTotal: number;
}

export interface AdminReferrerSummary {
  referrerUid: string;
  referrerUsername: string;
  referrerPhone: string;
  referrerCode: string;
  totalReferrals: number;
  depositedCount: number;
  notDepositedCount: number;
  totalDepositContribution: number;
  totalTurnover: number;
  pendingCommissionTotal: number;
  paidCommissionTotal: number;
  referrals: ReferralHistoryEntry[];
}

export interface WalletTransaction {
  id: string; // unique transaction ID, e.g. "tx_1729112345678_k9x2"
  uid: string;
  type: TransactionType;
  category: 'credit' | 'debit';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceId?: string; // UTR, withdrawalId, betId, period, code
  description: string;
  timestamp: number;
  status: 'completed' | 'pending' | 'rejected';
  metadata?: Record<string, unknown>;
  integritySeal?: string;
}

export interface ReconciliationReport {
  uid: string;
  username: string;
  currentBalance: number;
  calculatedBalance: number;
  discrepancy: number; // current - calculated
  isMatch: boolean;
  totalDeposited: number;
  totalWithdrawn: number;
  totalBet: number;
  totalWon: number;
  totalAdjusted: number;
  totalGifts: number;
  totalBonuses: number;
  transactionsCount: number;
  lastReconciledAt: number;
}

export interface WithdrawalRecord {
  id: string;
  uid: string;
  username: string;
  phone: string;
  amount: number; // INR amount deducted from wallet
  usdtAmount?: number; // If payoutMethod === 'USDT (ERC20)', the USDT ($) payout amount
  payoutMethod: 'Bank Transfer' | 'UPI' | 'USDT (ERC20)';
  accountDetails: {
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    holderName?: string;
    upiId?: string;
    usdtAddress?: string;
    usdtNetwork?: 'ERC20';
  };
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: number;
  processedAt?: number;
  processedBy?: string;
  rejectionReason?: string;
}

export interface GiftCode {
  code: string;
  amount: number;
  maxUses: number;
  usedCount: number;
  claimedBy: Record<string, { uid: string; claimedAt: number }>;
  createdAt: number;
  expiresAt: number;
  createdBy: string;
  isActive: boolean;
  minVipLevel?: number;
}

export interface ChatMessage {
  id: string;
  uid: string;
  username: string;
  sender: 'user' | 'admin';
  text: string;
  timestamp: number;
  read: boolean;
}

export interface AdminSettings {
  appName: string;
  // System & Maintenance
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  maintenanceResumeTime?: string;
  maintenanceEstimatedResumeTime?: string;
  maintenanceBypassUids?: string[];
  announcement: string;
  // Master Game Switchboard
  allGamesEnabled?: boolean;
  wingoEnabled?: boolean;
  aviatorEnabled?: boolean;
  k3Enabled?: boolean;
  trxEnabled?: boolean;
  ludoEnabled?: boolean;
  dragonTigerEnabled?: boolean;
  liveQuizEnabled?: boolean;
  wheelEnabled?: boolean;
  // Financial & Payment Gateways
  minDeposit: number;
  maxDeposit: number;
  minWithdrawal: number;
  maxWithdrawal: number;
  usdtAddress?: string;
  usdtRate?: number;
  // Official UPI Cashier (Primary & Backup Channel)
  officialUpiId: string;
  officialUpiName: string;
  secondaryUpiId?: string;
  secondaryUpiName?: string;
  // Official USDT (ERC20) Cashier & Limits
  usdtErc20Address?: string;
  usdtNetwork?: string;
  minUsdtDeposit?: number;
  minUsdtWithdrawal?: number;
  usdtExchangeRate?: number;
  // Platform Zero-Loss Engine & House Edge
  zeroPlatformLossMode: boolean;
  minPlatformProfitPercent: number;
  autoGameResolution: boolean;
  colorGreenMultiplier: number;
  colorRedMultiplier: number;
  colorVioletMultiplier: number;
  numberMultiplier: number;
  sizeMultiplier: number;
  payoutFeePercent: number;
  supportPhone: string;
  supportTelegram: string;
  aviatorCrashRTP: number;
  k3Multiplier: number;
  minesHouseEdge: number;
  // Promotional & Loyalty Settings
  signupBonusAmount: number;
  firstDepositBonusPercent: number;
  firstDepositBonusMaxCap: number;
  referralBonusAmount: number;
  referralRequiredDays: number;
  referralQualifyingDays?: number;
  referralDailyBetRequirement: number;
  referralQualifyingBet?: number;
  checkInBonuses: number[];
  dailyStreakRewards?: number[];
  mlmLevel1Rate?: number;
  mlmLevel2Rate?: number;
  mlmLevel3Rate?: number;
  featureMlm?: boolean;
  // All 29 Core App Features & Switches
  allowUserSignup?: boolean;
  allowUserLogin?: boolean;
  allowUpiDeposit?: boolean;
  allowUsdtDeposit?: boolean;
  allowWithdrawals?: boolean;
  allowBankWithdrawal?: boolean;
  allowUpiWithdrawal?: boolean;
  allowUsdtWithdrawal?: boolean;
  ludoVoiceChatEnabled?: boolean;
  ludoChatPresetsEnabled?: boolean;
  featureWinGo30s?: boolean;
  featureWinGo1min?: boolean;
  featureWinGo3min?: boolean;
  featureTrxWinGo?: boolean;
  featureAviator?: boolean;
  featureK3Dice?: boolean;
  feature5DLotre?: boolean;
  featureMines?: boolean;
  featureDeposits?: boolean;
  featureWithdrawals?: boolean;
  featureUsdtDeposit?: boolean;
  featureUsdtWithdrawal?: boolean;
  featureGiftCodes?: boolean;
  featureReferrals?: boolean;
  featureSignupBonus?: boolean;
  featureFirstDepositBonus?: boolean;
  featureLiveChat?: boolean;
  featureDeviceApproval?: boolean;
  featureAudioSettings?: boolean;
  roundDurationSeconds?: number;
  upiId?: string;
  upiMerchantName?: string;
  requireDeviceApproval?: boolean;
  announcementText?: string;
  // Custom Game Parameters
  aviatorNextCrash?: number | null;
  aviatorMaxCap?: number;
  aviatorTargetRtp?: number;
  wingoResultOverrides?: Record<string, number | null>;
  wingo_override?: Partial<Record<'30s' | '1min' | '3min', WinGoOverridePayload>>;
  // Multiple UPI Management
  upiChannels?: UpiChannel[];
  activeUpiChannelId?: string;
  // Feature Modules Map synced inside /admin_settings
  featureModulesMap?: Record<string, FeatureModule>;
  // Master Security PIN
  masterSecurityPin?: string;
  // Android APK & Update Management
  apkDownloadEnabled?: boolean;
  apkVersionName?: string;
  apkFileName?: string;
  apkDownloadUrl?: string;
  apkFileSize?: string;
  apkReleaseNotes?: string;
  apkForceUpdatePrompt?: boolean;
  // Live Admin Ads & App Update Popup System (/admin_settings/app_popup)
  app_popup?: AppPopupConfig;
  // Custom Lobby Ad Slides (/admin_settings/ad_slides)
  ad_slides?: AdSlideItem[];
  depositOfferTag?: string;
  depositOfferExtraPercent?: number;
  // Global Authentication & Signup/Login Page Configuration (/admin_settings/auth_config)
  auth_config?: AuthConfig;
  // Real-Time Currency Converter Configuration (/admin_settings/currency_config)
  currency_config?: CurrencyConverterConfig;
  // Official Telegram Support Configuration (/admin_settings/telegram_support)
  telegram_support?: TelegramSupportConfig;
  // Audio & Sound System Configuration (/admin_settings/audio_config)
  audio_config?: AudioSystemConfig;
  updatedAt?: number;
}

export interface AudioSystemConfig {
  enabled: boolean;
  allowUserAudioControls: boolean;
  sfxAllowed: boolean;
  bgmAllowed: boolean;
  defaultSfxEnabled: boolean;
  defaultBgmEnabled: boolean;
  defaultSfxVolume: number;
  defaultBgmVolume: number;
  updatedAt?: number;
  updatedBy?: string;
}

export interface CurrencyConverterConfig {
  enabled: boolean;
  defaultCurrency: string;
  rateMode: 'live_api' | 'custom_manual';
  rateAdjustmentPercent: number;
  enabledCurrencies: string[];
  customRatesFromInr: Record<string, number>;
  showInWalletDashboard: boolean;
  showBreakdownConversion: boolean;
  allowUserCurrencySwitch: boolean;
  updatedAt?: number;
  updatedBy?: string;
}

export interface TelegramSupportConfig {
  enabled: boolean;
  supportTitle: string;
  telegramUsernameOrLink: string;
  buttonText: string;
  updatedAt?: number;
  updatedBy?: string;
}

export interface AuthConfig {
  otpLoginEnabled: boolean;
  passwordLoginEnabled?: boolean;
  directLoginEnabled?: boolean;
  allowNewUserSignup?: boolean;
  defaultAuthTab?: 'login' | 'register' | 'otp';
  defaultLoginMethod?: 'otp' | 'password' | 'direct';
  showNameFieldOnSignup?: boolean;
  showReferralFieldOnSignup?: boolean;
  requireReferralOnSignup?: boolean;
  minPasswordLength?: number;
  loginPageTitle?: string;
  loginPageSubtitle?: string;
  signupBannerText?: string;
  signupButtonText?: string;
  loginButtonText?: string;
  updatedAt?: number;
  updatedBy?: string;
}

export interface AdSlideItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tag: string;
  imageUrl?: string;
  actionUrl?: string;
  buttonText?: string;
  gradient?: string;
  enabled: boolean;
  createdAt?: number;
}

export interface AppPopupConfig {
  enabled: boolean;
  title: string;
  message: string;
  badgeText?: string;
  discountTag?: string;
  popupType?: 'signup_bonus' | 'deposit_offer' | 'custom_ad' | 'app_update' | 'important_notice' | 'vip_referral';
  imageUrl?: string;
  buttonText: string;
  actionUrl?: string;
  showEveryTime?: boolean;
  forceShowId?: number;
  slides?: AdSlideItem[];
  updatedAt?: number;
  updatedBy?: string;
}

export interface UpiChannel {
  id: string;
  upiId: string;
  merchantName: string;
  isActive: boolean;
  label?: string;
  addedAt?: number;
}

export type UserNotificationType =
  | 'support_update'
  | 'withdrawal_processed'
  | 'deposit_processed'
  | 'mlm_commission'
  | 'system_alert';

export interface UserNotification {
  id: string;
  uid: string;
  type: UserNotificationType;
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
  statusBadge?: 'approved' | 'rejected' | 'pending' | 'replied' | 'resolved' | 'info';
  referenceId?: string;
  amount?: number;
  actionTarget?: 'support' | 'wallet_records' | 'wallet_withdraw' | 'referral';
}

export interface AdminCommand {
  commandId: string;
  action: 'maintenance_toggle' | 'balance_override' | 'round_override' | 'device_approval' | 'broadcast';
  payload: Record<string, unknown>;
  issuedBy: string;
  timestamp: number;
  status: 'executed' | 'pending';
}

export interface FeatureModule {
  id: string;
  name: string;
  category: 'GAME' | 'FINANCIAL' | 'BONUS' | 'SECURITY' | 'ENGAGEMENT' | 'CUSTOM';
  description: string;
  enabled: boolean;
  visibleInUserApp: boolean;
  status: 'active' | 'maintenance' | 'deactivated';
  isCoreSystem?: boolean;
  badgeText?: string;
  minVipLevel?: number;
  config?: Record<string, string | number | boolean>;
  updatedAt: number;
  updatedBy: string;
}

export interface AuditLogItem {
  id: string;
  timestamp: number;
  actor: string;
  category: 'AUTH' | 'FINANCIAL' | 'BALANCE' | 'DEVICE' | 'GAME_CONTROL' | 'SETTINGS' | 'FEATURE' | 'GIFT_CODE';
  action: string;
  details: string;
  targetUser?: string;
  affectedRecordId?: string;
  reason?: string;
  outcome?: 'SUCCESS' | 'DENIED' | 'BACKUP_CREATED';
  ipAddress?: string;
}

export interface FirebaseConnectionConfig {
  databaseUrl: string;
  apiKey?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  databaseURL?: string;
  enabled?: boolean;
}

export interface RoundSettlementNotice {
  resultId: string;
  roundPeriod: string;
  gameName?: string;
  gameType: '30s' | '1min' | '3min' | '5min';
  winningNumber: number;
  winningColors: BetColor[];
  winningSize: BetSize;
  uid: string;
  isWin: boolean;
  totalBetAmount: number;
  totalPayout: number;
  netProfit: number;
  walletBalanceAfter: number;
  bets: LiveBet[];
  settledAt: number;
  acknowledged?: boolean;
}

export type NewsPollCategory =
  | 'Gold & Silver'
  | 'Stock Market'
  | 'Crypto'
  | 'India & World News'
  | 'Sports';

export type NewsPollStatus =
  | 'LIVE'
  | 'APPROVED'
  | 'VERIFYING'
  | 'RESOLVED'
  | 'VOID'
  | 'ARCHIVED'
  | 'PENDING_APPROVAL'
  | 'REJECTED'
  | 'EXPIRED';

export type NewsPollOutcome = 'YES' | 'NO' | 'VOID' | 'PENDING';

export interface NewsFeedSource {
  feedId: string;
  name: string;
  publisher: string;
  url: string;
  category: NewsPollCategory;
  tier: 1 | 2;
  isBackup?: boolean;
  status: 'healthy' | 'retrying' | 'failed' | 'skipped_broken' | 'untested';
  lastCheckedAt: number | null;
  lastCheckedAtIST: string | null;
  lastSuccessAt: number | null;
  lastSuccessAtIST: string | null;
  latestItemTitle: string | null;
  latestItemPubDate: string | null;
  itemsDiscovered: number;
  errorCount: number;
  lastError: string | null;
  retryAfter: number | null;
  backoffMs: number;
}

export interface NewsQuizParticipation {
  participationId: string;
  pollId: string;
  uid: string;
  username: string;
  option: 'YES' | 'NO';
  stakeAmount: number;
  multiplier: number;
  potentialPayout: number;
  debitTxId: string;
  participatedAt: number;
  participatedAtIST: string;
  status: 'ACTIVE' | 'WON' | 'LOST' | 'REFUNDED_VOID';
  payoutAmount?: number;
  settlementTxId?: string;
  settledAt?: number;
  settledAtIST?: string;
  clientSynced?: boolean;
}

export interface NewsQuizSettlementRecord {
  settlementId: string;
  pollId: string;
  question: string;
  category: NewsPollCategory;
  uid: string;
  username: string;
  selectedOption: 'YES' | 'NO';
  verifiedOutcome: 'YES' | 'NO' | 'VOID';
  stakeAmount: number;
  payoutAmount: number;
  netProfit: number;
  status: 'WON' | 'LOST' | 'REFUNDED_VOID';
  debitTxId: string;
  settlementTxId: string;
  settledAt: number;
  settledAtIST: string;
}

export interface NewsPollItem {
  pollId: string;
  question: string;
  options: ['YES', 'NO'];
  category: NewsPollCategory;
  context: string;
  headline: string;
  resolutionRule: string;
  verificationWindowHours: number;
  isMarketDisclaimerRequired: boolean;
  sourceUrl: string;
  sourceName: string;
  confirmingSources: string[];
  publishedAt: number;
  publishedAtIST: string;
  createdAt: number;
  createdAtIST: string;
  opensAt: number;
  opensAtIST: string;
  closesAt: number;
  closesAtIST: string;
  importanceScore: number;
  selectionReason: string;
  fingerprint: string;
  generationMethod: 'gemini_ai' | 'rule_based_fallback';
  generationNote?: string;
  status: NewsPollStatus;
  outcome?: NewsPollOutcome;
  verifiedOutcome?: 'YES' | 'NO' | 'VOID';
  verificationSource?: string;
  verificationEvidence?: string;
  verifiedAt?: number;
  verifiedAtIST?: string;
  expiresFromDbAt?: number;
  expiresFromDbAtIST?: string;
  cleanedUpFromActiveAt?: number;
  cleanedUpFromActiveAtIST?: string;
  approvedBy?: string;
  approvedAt?: number;
  approvedAtIST?: string;
  rejectedBy?: string;
  rejectedAt?: number;
  rejectedAtIST?: string;
  rejectionReason?: string;
  yesVotes: number;
  noVotes: number;
  totalVotes: number;
  yesPool: number;
  noPool: number;
  totalPool: number;
  houseMarginPercent?: number;
  houseMarginAmount?: number;
  distributablePool?: number;
  rewardMultiplier: number;
  winnersCount?: number;
  totalRewardsPaid?: number;
  totalRefundsPaid?: number;
  userVote?: 'YES' | 'NO' | null;
  userParticipation?: NewsQuizParticipation | null;
}

export interface NewsPollSystemLog {
  id: string;
  timestamp: number;
  timestampIST: string;
  type:
    | 'FEED_DISCOVERY'
    | 'RSS_MONITOR'
    | 'HOURLY_RANK'
    | 'POLL_GENERATED'
    | 'AUTO_PUBLISHED'
    | 'PARTICIPATION_RECORDED'
    | 'RESULT_VERIFIED'
    | 'REWARDS_PROCESSED'
    | 'SERVER_CLEANUP'
    | 'ADMIN_APPROVAL'
    | 'ADMIN_REJECT'
    | 'POLL_EXPIRED'
    | 'ERROR';
  message: string;
  details?: string;
}

export interface NewsPollLeaderboardEntry {
  uid: string;
  username: string;
  totalVotes: number;
  winsCount?: number;
  totalStaked?: number;
  totalWon?: number;
  categoriesVoted: number;
  lastVotedAt: number;
  lastVotedAtIST: string;
}

