import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { AuthScreen } from './components/auth/AuthScreen';
import { BiometricLockScreen } from './components/auth/BiometricLockScreen';
import { DashboardPage } from './pages/DashboardPage';
import { ContractsPage } from './pages/ContractsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ContractFormModal } from './components/contracts/ContractFormModal';
import { ContractDetailModal } from './components/contracts/ContractDetailModal';
import { Contract } from './types/contract';

const MainApp: React.FC = () => {
  const { user, isDemo, authLoading, isLocked, activeTab, contracts } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-10 h-10 rounded-full border-4 border-brand-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user && !isDemo) {
    return <AuthScreen />;
  }

  if (isLocked) {
    return <BiometricLockScreen />;
  }

  const selectedContract = selectedContractId
    ? contracts.find((c) => c.id === selectedContractId) ?? null
    : null;

  const openAddModal = () => {
    setEditingContract(null);
    setFormOpen(true);
  };

  const openEditModal = (contract: Contract) => {
    setSelectedContractId(null);
    setEditingContract(contract);
    setFormOpen(true);
  };

  return (
    <AppShell onAddContract={openAddModal}>
      {activeTab === 'dashboard' && (
        <DashboardPage
          onAddContract={openAddModal}
          onSelectContract={(c) => setSelectedContractId(c.id)}
        />
      )}
      {activeTab === 'contracts' && (
        <ContractsPage
          onAddContract={openAddModal}
          onSelectContract={(c) => setSelectedContractId(c.id)}
        />
      )}
      {activeTab === 'analytics' && (
        <AnalyticsPage onSelectContract={(c) => setSelectedContractId(c.id)} />
      )}
      {activeTab === 'settings' && <SettingsPage />}

      {formOpen && (
        <ContractFormModal
          initial={editingContract}
          onClose={() => {
            setFormOpen(false);
            setEditingContract(null);
          }}
        />
      )}

      {selectedContract && (
        <ContractDetailModal
          contract={selectedContract}
          onClose={() => setSelectedContractId(null)}
          onEdit={openEditModal}
        />
      )}
    </AppShell>
  );
};

export const App: React.FC = () => (
  <AppProvider>
    <MainApp />
  </AppProvider>
);

export default App;
