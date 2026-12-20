import React, { Suspense, lazy } from 'react';
import { NavigationTab } from '../../context/FileManagerContext';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { ViewSuspenseFallback } from '../common/ViewSuspenseFallback';
import { CloudFile } from '../../types';
import { FileBrowser } from '../FileBrowser/FileBrowser';

const MultiCloudDashboardView = lazy(() =>
  import('../Dashboard/MultiCloudDashboardView').then((m) => ({ default: m.MultiCloudDashboardView }))
);
const GalleryView = lazy(() =>
  import('../Gallery/GalleryView').then((m) => ({ default: m.GalleryView }))
);
const CrossAccountSearchView = lazy(() =>
  import('../Search/CrossAccountSearchView').then((m) => ({ default: m.CrossAccountSearchView }))
);
const AccountsCenterView = lazy(() =>
  import('../Accounts/AccountsCenterView').then((m) => ({ default: m.AccountsCenterView }))
);
const OfflineFilesView = lazy(() =>
  import('../Offline/OfflineFilesView').then((m) => ({ default: m.OfflineFilesView }))
);
const QuotaGovernorView = lazy(() =>
  import('../Quota/QuotaGovernorView').then((m) => ({ default: m.QuotaGovernorView }))
);
const PendingOperationsView = lazy(() =>
  import('../Operations/PendingOperationsView').then((m) => ({ default: m.PendingOperationsView }))
);
const SecurityAuditView = lazy(() =>
  import('../Security/SecurityAuditView').then((m) => ({ default: m.SecurityAuditView }))
);
const AdminConsoleView = lazy(() =>
  import('../Admin/AdminConsoleView').then((m) => ({ default: m.AdminConsoleView }))
);
const SettingsView = lazy(() =>
  import('../Settings/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const LegalComplianceView = lazy(() =>
  import('../Legal/LegalComplianceView').then((m) => ({ default: m.LegalComplianceView }))
);
const HelpSupportView = lazy(() =>
  import('../Help/HelpSupportView').then((m) => ({ default: m.HelpSupportView }))
);
const NotFoundView = lazy(() =>
  import('../common/NotFoundView').then((m) => ({ default: m.NotFoundView }))
);

interface ViewRouterProps {
  currentTab: NavigationTab;
  onOpenUpload: () => void;
  onOpenNewFolder: () => void;
  onOpenDetails: (file: CloudFile) => void;
  onOpenQuickLook: (file: CloudFile) => void;
  onOpenMove: (file: CloudFile) => void;
  onOpenAddAccount: () => void;
}

export const ViewRouter: React.FC<ViewRouterProps> = ({
  currentTab,
  onOpenUpload,
  onOpenNewFolder,
  onOpenDetails,
  onOpenQuickLook,
  onOpenMove,
  onOpenAddAccount,
}) => {
  const renderScreen = () => {
    switch (currentTab) {
      case 'files':
      case 'starred':
      case 'recent':
      case 'trash':
        return (
          <FileBrowser
            onOpenUpload={onOpenUpload}
            onOpenNewFolder={onOpenNewFolder}
            onOpenDetails={onOpenDetails}
            onOpenQuickLook={onOpenQuickLook}
            onOpenMove={onOpenMove}
            onOpenAddAccount={onOpenAddAccount}
          />
        );
      case 'gallery':
        return <GalleryView onOpenAddAccount={onOpenAddAccount} />;
      case 'search':
        return <CrossAccountSearchView onOpenDetails={onOpenDetails} />;
      case 'accounts':
        return <AccountsCenterView onOpenAddAccount={onOpenAddAccount} />;
      case 'quotas':
        return <QuotaGovernorView />;
      case 'operations':
        return <PendingOperationsView />;
      case 'offline':
        return <OfflineFilesView onOpenDetails={onOpenDetails} />;
      case 'security':
      case 'security_policies':
        return <SecurityAuditView />;
      case 'admin':
        return <AdminConsoleView />;
      case 'dashboard':
        return (
          <MultiCloudDashboardView
            onOpenAddAccount={onOpenAddAccount}
            onOpenUpload={onOpenUpload}
            onOpenNewFolder={onOpenNewFolder}
            onOpenDetails={onOpenDetails}
          />
        );
      case 'settings':
        return <SettingsView />;
      case 'legal':
        return <LegalComplianceView />;
      case 'help':
        return <HelpSupportView />;
      default:
        return <NotFoundView />;
    }
  };

  return (
    <ErrorBoundary fallbackTitle={`Error rendering ${currentTab} view`}>
      <Suspense fallback={<ViewSuspenseFallback />}>{renderScreen()}</Suspense>
    </ErrorBoundary>
  );
};
