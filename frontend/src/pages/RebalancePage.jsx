import React, { useState, useEffect } from 'react';
import { rebalanceApi } from '../api/rebalanceApi';
import { getExplorerUrl } from '../utils/crypto';
import {
  Layers,
  Send,
  ArrowDownToLine,
  RefreshCw,
  Loader2,
  Copy,
  CheckCircle2,
  Fuel,
  Clock,
  Landmark,
  AlertCircle,
  AlertTriangle,
  BarChart3,
  ExternalLink,
  Info,
  FileText,
  XCircle,
  ShieldCheck,
  Split,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  RotateCcw
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '../components/ui/dialog';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { cn } from '../utils/cn';

const formatTehranDateTime = (dateStr) => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    const formatter = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    return formatter.format(d);
  } catch {
    return dateStr;
  }
};

export default function RebalancePage({ onShowToast, onNavigateToRecords }) {
  const [wallets, setWallets] = useState([]);
  const [securitySpecs, setSecuritySpecs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeNetworkTab, setActiveNetworkTabState] = useState(() => {
    try {
      const saved = localStorage.getItem('crypto_active_network_tab');
      if (['bsc', 'eth', 'ton'].includes(saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'bsc';
  });

  const setActiveNetworkTab = (net) => {
    setActiveNetworkTabState(net);
    try {
      localStorage.setItem('crypto_active_network_tab', net);
    } catch {
      // ignore
    }
  };

  // Multi-Vault Many-to-Many Destination Splits (1 to 5 vaults, integer percentages, sum strictly 100%)
  const [vaultSplits, setVaultSplits] = useState([
    { address: '', percentage: 100 }
  ]);

  const isValidEvmAddress = (addr) => /^0x[0-9a-fA-F]{40}$/.test((addr || '').trim());
  const totalPercentage = vaultSplits.reduce((acc, v) => acc + (parseInt(v.percentage, 10) || 0), 0);
  const isPercentageValid = totalPercentage === 100;
  const areAddressesValid = vaultSplits.every((v) => isValidEvmAddress(v.address));
  const arePercentagesPositive = vaultSplits.every((v) => (parseInt(v.percentage, 10) || 0) > 0);
  const isVaultConfigValid = isPercentageValid && areAddressesValid && arePercentagesPositive && vaultSplits.length >= 1 && vaultSplits.length <= 5;

  const handleAddVault = () => {
    if (vaultSplits.length >= 5) return;
    setVaultSplits((prev) => [
      ...prev,
      {
        address: '',
        percentage: 0
      }
    ]);
  };

  const handleRemoveVault = (index) => {
    if (vaultSplits.length <= 1) return;
    setVaultSplits((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateVault = (index, field, value) => {
    setVaultSplits((prev) => {
      const updated = [...prev];
      if (field === 'percentage') {
        const parsed = parseInt(value, 10);
        updated[index] = {
          ...updated[index],
          percentage: isNaN(parsed) ? 0 : Math.max(0, Math.min(100, parsed))
        };
      } else {
        updated[index] = {
          ...updated[index],
          [field]: value
        };
      }
      return updated;
    });
  };

  const renderVaultSplitsEditor = (disabled = false) => {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 space-y-3 mb-4">
        {/* Header Row */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
            <Landmark className="h-4 w-4 text-zinc-400" />
            <span>مقاصد ریبالانسینگ</span>
          </div>
          <div>
            {isPercentageValid ? (
              <Badge variant="success" className="gap-1.5 text-xs font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                مجموع: ۱۰۰٪ (تراز کامل)
              </Badge>
            ) : (
              <Badge variant="destructive" className="gap-1.5 text-xs font-medium">
                <AlertTriangle className="h-3.5 w-3.5" />
                مجموع: {totalPercentage}٪ ({totalPercentage < 100 ? `کسری ${100 - totalPercentage}٪` : `مازاد ${totalPercentage - 100}٪`})
              </Badge>
            )}
          </div>
        </div>

        {/* Destination Rows */}
        <div className="space-y-2">
          {vaultSplits.map((v, vIdx) => {
            const isAddrValid = isValidEvmAddress(v.address);
            const isPctValid = (parseInt(v.percentage, 10) || 0) > 0;
            const hasError = (v.address && !isAddrValid) || (!isPctValid && v.percentage !== '');

            return (
              <div
                key={vIdx}
                className={cn(
                  "flex items-center gap-2 rounded-md border p-2 bg-zinc-950/60 transition-colors",
                  hasError ? "border-red-900/50" : "border-zinc-800"
                )}
              >
                {/* Index badge */}
                <Badge
                  variant="outline"
                  className="h-9 w-14 shrink-0 justify-center font-mono text-xs text-zinc-400 bg-zinc-900/60 border-zinc-800"
                >
                  #{vIdx + 1}
                </Badge>

                {/* Address Input */}
                <div className="flex-1">
                  <Input
                    type="text"
                    value={v.address}
                    disabled={disabled}
                    onChange={(e) => handleUpdateVault(vIdx, 'address', e.target.value.trim())}
                    placeholder="0x... آدرس کیف‌پول مقصد"
                    dir="ltr"
                    className={cn(
                      "h-9 font-mono text-xs text-left",
                      v.address && !isAddrValid && "border-red-500 focus-visible:ring-red-500",
                      v.address && isAddrValid && "border-emerald-600 focus-visible:ring-emerald-600"
                    )}
                  />
                </div>

                {/* Percentage Input */}
                <div className="relative w-24 shrink-0">
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={v.percentage}
                    disabled={disabled}
                    onChange={(e) => handleUpdateVault(vIdx, 'percentage', e.target.value)}
                    placeholder="درصد"
                    dir="ltr"
                    className={cn(
                      "h-9 text-center font-mono text-sm pl-7",
                      !isPctValid && "border-red-500 focus-visible:ring-red-500"
                    )}
                  />
                  <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-500">
                    %
                  </span>
                </div>

                {/* Remove Button */}
                {!disabled && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveVault(vIdx)}
                    disabled={vaultSplits.length <= 1}
                    title={vaultSplits.length <= 1 ? 'حداقل یک مقصد الزامی است' : 'حذف مقصد'}
                    className="h-9 w-9 shrink-0 text-zinc-500 hover:text-red-400 hover:bg-red-950/30 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>

        {/* Add Destination Button & Warnings */}
        {!disabled && (
          <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddVault}
              disabled={vaultSplits.length >= 5}
              className="h-8 gap-1.5 text-xs text-zinc-300 border-zinc-800 hover:bg-zinc-800 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              افزودن مقصد جدید ({vaultSplits.length} از ۵)
            </Button>

            {!isVaultConfigValid && (
              <span className="text-xs text-red-400 font-medium">
                {!isPercentageValid
                  ? 'مجموع درصدها باید دقیقاً ۱۰۰٪ باشد.'
                  : !arePercentagesPositive
                  ? 'درصد هر مقصد باید عدد مثبت بزرگتر از صفر باشد.'
                  : !areAddressesValid
                  ? 'لطفاً برای تمام مقاصد یک آدرس معتبر (0x...) وارد نمایید.'
                  : ''}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  // Individual Sweep Modal State
  const [selectedWallet, setSelectedWallet] = useState(null);
  const [sweepAsset, setSweepAsset] = useState('USDT');
  const [sweeping, setSweeping] = useState(false);
  const [sweepResult, setSweepResult] = useState(null);
  const [sweepError, setSweepError] = useState('');
  const [gasEstimate, setGasEstimate] = useState(null);
  const [estimatingGas, setEstimatingGas] = useState(false);
  const [operatorMnemonic, setOperatorMnemonic] = useState('');
  const [showMnemonic, setShowMnemonic] = useState(false);
  const [mnemonicError, setMnemonicError] = useState('');

  // Batch Multi-Select & Rebalance State
  const [selectedIndexes, setSelectedIndexes] = useState([]);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchProgress, setBatchProgress] = useState({
    running: false,
    currentStep: 0,
    totalSteps: 0,
    currentWallet: null,
    logs: [],
    completed: false,
    hasError: false,
    errorReason: ''
  });

  // TON Treasury State (Informational Only - TON is Memo-based Direct Treasury)
  const [tonData, setTonData] = useState(null);

  const nativeCoin = activeNetworkTab === 'eth' ? 'ETH' : 'BNB';
  const isTestnetEnv = Boolean(securitySpecs?.is_testnet || wallets.some(w => w.is_testnet));
  const getTxExplorerUrl = (txHash, network = activeNetworkTab) => {
    return getExplorerUrl(network, txHash, 'tx', isTestnetEnv);
  };

  const fetchGasEstimate = async (wallet, asset, network = activeNetworkTab) => {
    if (!wallet) return;
    try {
      setEstimatingGas(true);
      const est = await rebalanceApi.estimateGas({
        derivationIndex: wallet.derivation_index,
        asset: asset,
        treasuryAddress: vaultSplits[0]?.address,
        network: network
      });
      setGasEstimate(est);
    } catch (err) {
      console.warn('Failed to estimate gas from node:', err);
    } finally {
      setEstimatingGas(false);
    }
  };

  const loadData = async (isManual = false, targetNetwork = activeNetworkTab) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const promises = [
        targetNetwork === 'ton' ? Promise.resolve([]) : rebalanceApi.getWallets(targetNetwork)
      ];

      if (!securitySpecs) {
        promises.push(rebalanceApi.getSecuritySpecs().catch(() => null));
      } else {
        promises.push(Promise.resolve(securitySpecs));
      }

      if (targetNetwork === 'ton') {
        promises.push(rebalanceApi.getTONTreasury().catch((err) => {
          console.warn('Failed to load TON treasury:', err);
          return null;
        }));
      }

      const [walletsData, specsData, tonTreasuryData] = await Promise.all(promises);

      setWallets(walletsData || []);
      if (specsData) setSecuritySpecs(specsData);
      if (tonTreasuryData) setTonData(tonTreasuryData);
      if (isManual) onShowToast?.(`اطلاعات والت‌ها و نود ${targetNetwork.toUpperCase()} به‌روزرسانی شد.`, 'success');
    } catch (err) {
      onShowToast?.(`خطا در دریافت اطلاعات: ${err.message}`, 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Helper to reset sensitive mnemonic in memory (Zero-Key RAM policy)
  const resetSensitiveState = () => {
    setOperatorMnemonic('');
    setMnemonicError('');
    setShowMnemonic(false);
  };

  const handleCloseSingleSweep = () => {
    setSelectedWallet(null);
    setSweepResult(null);
    setSweepError('');
    setGasEstimate(null);
    resetSensitiveState();
  };

  const handleCloseBatchModal = () => {
    if (batchProgress.running) return;
    setShowBatchModal(false);
    setBatchProgress({
      running: false,
      currentStep: 0,
      totalSteps: 0,
      currentWallet: null,
      logs: [],
      completed: false,
      hasError: false,
      errorReason: ''
    });
    resetSensitiveState();
  };

  const handleRetryBatch = () => {
    setBatchProgress((prev) => ({
      ...prev,
      running: false,
      completed: false,
      hasError: false,
      errorReason: '',
      currentStep: 0
    }));
  };

  const renderMnemonicInput = (disabled = false) => {
    const rawMnemonic = (operatorMnemonic || '').trim();
    const words = rawMnemonic ? rawMnemonic.split(/\s+/).filter(Boolean) : [];
    const count = words.length;

    return (
      <div className="mb-4 space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-zinc-300">
            عبارت بازیابی ۱۲ کلمه‌ای:
          </label>
          <span className="text-[11px] font-mono">
            {count === 0 ? (
              <span className="text-zinc-500">جهت امضای تراکنش الزامی است</span>
            ) : count === 12 || count === 24 ? (
              <span className="text-emerald-400 font-semibold">{count} کلمه کامل ✓</span>
            ) : (
              <span className="text-amber-400 font-semibold">{count} کلمه وارد شده (نیاز به ۱۲ یا ۲۴)</span>
            )}
          </span>
        </div>
        <div className="relative">
          <Input
            type={showMnemonic ? "text" : "password"}
            placeholder="۱۲ کلمه بازیابی را با فاصله وارد کنید (مثال: tomato service congress ...)"
            value={operatorMnemonic}
            onChange={(e) => {
              setOperatorMnemonic(e.target.value);
              if (mnemonicError) setMnemonicError('');
            }}
            disabled={disabled}
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
            data-lpignore="true"
            dir="ltr"
            className={cn(
              "font-mono text-xs text-left pl-10",
              mnemonicError && "border-red-500 focus-visible:ring-red-500"
            )}
          />
          <button
            type="button"
            onClick={() => setShowMnemonic(!showMnemonic)}
            tabIndex={-1}
            className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 p-1"
            title={showMnemonic ? "مخفی کردن" : "نمایش کلمات"}
          >
            {showMnemonic ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {mnemonicError && (
          <p className="text-[11px] text-red-400 font-medium mt-1">
            {mnemonicError}
          </p>
        )}
      </div>
    );
  };

  useEffect(() => {
    loadData(false, activeNetworkTab);
    setSelectedIndexes([]);
    setSelectedWallet(null);
    setShowBatchModal(false);
    resetSensitiveState();
  }, [activeNetworkTab]);

  const handleOpenSweep = (wallet) => {
    resetSensitiveState();
    setSelectedWallet(wallet);
    const initialAsset = wallet.usdt_balance > 0 ? 'USDT' : nativeCoin;
    setSweepAsset(initialAsset);
    setSweepResult(null);
    setSweepError('');
    setGasEstimate(null);
    fetchGasEstimate(wallet, initialAsset, activeNetworkTab);
  };

  const handleAssetChange = (newAsset) => {
    setSweepAsset(newAsset);
    if (selectedWallet) {
      fetchGasEstimate(selectedWallet, newAsset, activeNetworkTab);
    }
  };

  const handleExecuteSweep = async () => {
    if (!selectedWallet) return;
    if (!isVaultConfigValid) {
      onShowToast?.('پیکربندی مقاصد نامعتبر است: باید بین ۱ تا ۵ مقصد با مجموع دقیقاً ۱۰۰٪ و آدرس‌های معتبر باشد', 'error');
      return;
    }

    setMnemonicError('');
    setSweepError('');
    const rawMnemonic = (operatorMnemonic || '').trim();
    const words = rawMnemonic ? rawMnemonic.split(/\s+/).filter(Boolean) : [];
    const isPureXpub = !securitySpecs?.has_private_key_capability;

    if (isPureXpub || rawMnemonic) {
      if (words.length === 0) {
        const errMsg = 'ورود عبارت بازیابی ۱۲ کلمه‌ای جهت امضای تراکنش‌های ریبالانس الزامی است.';
        setMnemonicError(errMsg);
        setSweepError(errMsg);
        onShowToast?.(errMsg, 'error');
        return;
      }
      if (words.length !== 12 && words.length !== 24) {
        const errMsg = `عبارت بازیابی باید ۱۲ یا ۲۴ کلمه باشد (تعداد فعلی: ${words.length} کلمه).`;
        setMnemonicError(errMsg);
        setSweepError(errMsg);
        onShowToast?.(errMsg, 'error');
        return;
      }
    }

    try {
      setSweeping(true);
      setSweepResult(null);
      setSweepError('');

      const res = await rebalanceApi.sweepWallet({
        network: activeNetworkTab,
        derivationIndex: selectedWallet.derivation_index,
        asset: sweepAsset,
        vaultSplits: vaultSplits,
        realBroadcast: true,
        mnemonic: rawMnemonic || undefined
      });

      // Bank-grade security: wipe mnemonic immediately from memory upon broadcast
      setOperatorMnemonic('');
      setSweepResult(res);
      onShowToast?.(
        `تراکنش ریبالانس به ${vaultSplits.length} مقصد در نود ${activeNetworkTab.toUpperCase()} ثبت گردید`,
        'success'
      );
      loadData(false, activeNetworkTab);
    } catch (err) {
      const errDetail = err.response?.data?.error || err.message || 'خطا در اجرای سوئیپ';
      setSweepError(errDetail);
      onShowToast?.(`خطا: ${errDetail}`, 'error');
    } finally {
      setSweeping(false);
    }
  };

  const readyWallets = wallets.filter((w) => (w.native_balance || w.bnb_balance) > 0.0005 || w.usdt_balance > 0);
  const isAllSelected = wallets.length > 0 && wallets.every((w) => selectedIndexes.includes(w.derivation_index));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIndexes([]);
    } else {
      setSelectedIndexes(wallets.map((w) => w.derivation_index));
    }
  };

  const toggleSelectWallet = (index) => {
    setSelectedIndexes((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const getTargetWalletsForBatch = () => {
    if (selectedIndexes.length > 0) {
      return wallets.filter((w) => selectedIndexes.includes(w.derivation_index));
    }
    return wallets;
  };

  const handleOpenBatchModal = () => {
    const targets = getTargetWalletsForBatch();
    if (targets.length === 0) {
      onShowToast?.('هیچ والتی با موجودی آماده جهت ریبالانس وجود ندارد', 'error');
      return;
    }
    resetSensitiveState();
    setBatchProgress({
      running: false,
      currentStep: 0,
      totalSteps: targets.length,
      currentWallet: null,
      logs: [],
      completed: false,
      hasError: false,
      errorReason: ''
    });
    setShowBatchModal(true);
  };

  const handleExecuteBatchSweep = async () => {
    const targets = getTargetWalletsForBatch();
    if (targets.length === 0) return;
    if (!isVaultConfigValid) {
      onShowToast?.('پیکربندی مقاصد نامعتبر است: باید بین ۱ تا ۵ مقصد با مجموع دقیقاً ۱۰۰٪ و آدرس‌های معتبر باشد', 'error');
      return;
    }

    setMnemonicError('');
    const rawMnemonic = (operatorMnemonic || '').trim();
    const words = rawMnemonic ? rawMnemonic.split(/\s+/).filter(Boolean) : [];
    const isPureXpub = !securitySpecs?.has_private_key_capability;

    if (isPureXpub || rawMnemonic) {
      if (words.length === 0) {
        const errMsg = 'ورود عبارت بازیابی ۱۲ کلمه‌ای جهت امضای تراکنش‌های ریبالانس الزامی است.';
        setMnemonicError(errMsg);
        onShowToast?.(errMsg, 'error');
        return;
      }
      if (words.length !== 12 && words.length !== 24) {
        const errMsg = `عبارت بازیابی باید ۱۲ یا ۲۴ کلمه باشد (تعداد کلمات فعلی: ${words.length}).`;
        setMnemonicError(errMsg);
        onShowToast?.(errMsg, 'error');
        return;
      }
    }

    setBatchProgress({
      running: true,
      currentStep: 0,
      totalSteps: targets.length,
      currentWallet: targets[0],
      logs: [],
      completed: false,
      hasError: false,
      errorReason: ''
    });

    const newLogs = [];
    let stoppedOnError = false;

    for (let i = 0; i < targets.length; i++) {
      const w = targets[i];
      const asset = w.usdt_balance > 0 ? 'USDT' : nativeCoin;

      setBatchProgress((prev) => ({
        ...prev,
        currentStep: i + 1,
        currentWallet: w
      }));

      try {
        const res = await rebalanceApi.sweepWallet({
          network: activeNetworkTab,
          derivationIndex: w.derivation_index,
          asset: asset,
          vaultSplits: vaultSplits,
          realBroadcast: true,
          mnemonic: rawMnemonic || undefined
        });

        newLogs.push({
          success: true,
          index: w.derivation_index,
          address: w.address,
          asset: res.asset_swept || asset,
          amount: res.amount_swept,
          txHash: res.sweep_tx_hash,
          refuelTx: res.refuel_tx_hash,
          splits: res.splits,
          message: `والت #${w.derivation_index} با موفقیت به ${vaultSplits.length} مقصد تفکیک شد`
        });
      } catch (err) {
        const errDetail = err.response?.data?.error || err.message || 'خطای نامشخص در تراکنش';
        newLogs.push({
          success: false,
          index: w.derivation_index,
          address: w.address,
          asset: asset,
          message: `خطا در والت #${w.derivation_index}: ${errDetail}`
        });
        stoppedOnError = true;
        setBatchProgress((prev) => ({
          ...prev,
          logs: [...newLogs],
          hasError: true,
          errorReason: `عملیات به دلیل خطا در والت #${w.derivation_index} متوقف گردید تا از شکست تراکنش‌های بعدی جلوگیری شود.`
        }));
        // STOP IMMEDIATELY ON ERROR!
        break;
      }

      setBatchProgress((prev) => ({
        ...prev,
        logs: [...newLogs]
      }));

      if (i < targets.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 2500));
      }
    }

    // Only clear mnemonic if ALL completed successfully without errors
    if (!stoppedOnError) {
      setOperatorMnemonic('');
    }

    setBatchProgress((prev) => ({
      ...prev,
      running: false,
      completed: true
    }));

    loadData(false, activeNetworkTab);
    if (stoppedOnError) {
      onShowToast?.('عملیات به دلیل بروز خطا متوقف شد.', 'error');
    } else {
      onShowToast?.('عملیات ریبالانس دسته‌جمعی با موفقیت به پایان رسید', 'success');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Network Switcher Tabs (BSC, Ethereum, TON) */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          background: '#18181b',
          padding: '0.35rem',
          borderRadius: '8px',
          border: '1px solid #27272a',
          flexWrap: 'wrap'
        }}
      >
        <button
          className={`tab-btn ${activeNetworkTab === 'bsc' ? 'active' : ''}`}
          onClick={() => setActiveNetworkTab('bsc')}
          style={{
            flex: '1 1 200px',
            padding: '0.65rem 1rem',
            borderRadius: '6px',
            fontSize: '0.88rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            background: activeNetworkTab === 'bsc' ? '#27272a' : 'transparent',
            border: activeNetworkTab === 'bsc' ? '1px solid #3f3f46' : '1px solid transparent',
            color: activeNetworkTab === 'bsc' ? '#fafafa' : '#a1a1aa',
            cursor: 'pointer'
          }}
        >
          <span>بایننس اسمارت چین (BSC)</span>
        </button>

        <button
          className={`tab-btn ${activeNetworkTab === 'eth' ? 'active' : ''}`}
          onClick={() => setActiveNetworkTab('eth')}
          style={{
            flex: '1 1 200px',
            padding: '0.65rem 1rem',
            borderRadius: '6px',
            fontSize: '0.88rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            background: activeNetworkTab === 'eth' ? '#27272a' : 'transparent',
            border: activeNetworkTab === 'eth' ? '1px solid #3f3f46' : '1px solid transparent',
            color: activeNetworkTab === 'eth' ? '#fafafa' : '#a1a1aa',
            cursor: 'pointer'
          }}
        >
          <span>شبکه اتریوم (Ethereum - EVM)</span>
        </button>

        <button
          className={`tab-btn ${activeNetworkTab === 'ton' ? 'active' : ''}`}
          onClick={() => setActiveNetworkTab('ton')}
          style={{
            flex: '1 1 200px',
            padding: '0.65rem 1rem',
            borderRadius: '6px',
            fontSize: '0.88rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            background: activeNetworkTab === 'ton' ? '#27272a' : 'transparent',
            border: activeNetworkTab === 'ton' ? '1px solid #3f3f46' : '1px solid transparent',
            color: activeNetworkTab === 'ton' ? '#fafafa' : '#a1a1aa',
            cursor: 'pointer'
          }}
        >
          <span>شبکه تون (TON - GRAM)</span>
        </button>
      </div>

      {/* EVM Section (BSC and ETH) */}
      {(activeNetworkTab === 'bsc' || activeNetworkTab === 'eth') && (
        <>
          {/* Live Wallets Table & Sweep Trigger */}
          <div className="card-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem', flexWrap: 'wrap', gap: '0.8rem' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', color: '#fafafa', margin: 0 }}>
                  مدیریت ریبالانسینگ ({activeNetworkTab.toUpperCase()})
                </h3>
                <span style={{ fontSize: '0.82rem', color: '#fafafa', marginTop: '0.2rem', display: 'block' }}>
                  تعداد کل والت‌ها: <strong style={{ color: '#fafafa' }}>{wallets.length}</strong> | آماده ریبالانس: <strong style={{ color: '#fafafa' }}>{readyWallets.length}</strong>
                  {selectedIndexes.length > 0 && (
                    <span style={{ color: '#fafafa', marginRight: '0.5rem' }}>
                      | تیک‌خورده: <strong style={{ color: '#fafafa' }}>{selectedIndexes.length} والت</strong>
                    </span>
                  )}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                {selectedIndexes.length > 0 && (
                  <button
                    className="btn-sim-action"
                    onClick={handleOpenBatchModal}
                    style={{
                      background: 'var(--primary)',
                      color: '#09090b',
                      borderColor: 'var(--primary)',
                      padding: '0.55rem 1.1rem',
                      fontWeight: 700
                    }}
                  >
                    <Send size={15} />
                    ریبالانس دسته‌جمعی ({selectedIndexes.length} والت انتخابی)
                  </button>
                )}

                {readyWallets.length > 0 && selectedIndexes.length === 0 && (
                  <button
                    className="btn-sim-action btn-sim-success"
                    onClick={handleOpenBatchModal}
                    style={{
                      padding: '0.55rem 1.1rem',
                      fontWeight: 700
                    }}
                  >
                    <ArrowDownToLine size={15} />
                    ریبالانس یکجای همه والت‌های دارای موجودی ({readyWallets.length})
                  </button>
                )}

                <button
                  className="btn-sim-action"
                  onClick={() => loadData(true, activeNetworkTab)}
                  disabled={refreshing || loading}
                  style={{ padding: '0.55rem 0.9rem' }}
                >
                  {refreshing ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      در حال بروزرسانی...
                    </>
                  ) : (
                    <>
                      <RefreshCw size={14} />
                      بروزرسانی
                    </>
                  )}
                </button>
              </div>
            </div>

            {loading ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}>
                <Loader2 size={16} className="animate-spin" />
                <span>در حال دریافت اطلاعات والت‌ها و استعلام نود {activeNetworkTab.toUpperCase()}...</span>
              </div>
            ) : wallets.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                هنوز فاکتوری در شبکه {activeNetworkTab.toUpperCase()} صادر نشده است. ابتدا در تب "صدور فاکتور" یک فاکتور بسازید تا والت در اینجا نمایان شود.
              </div>
            ) : (
              <div className="table-container">
                <table className="custom-table" style={{ width: '100%', tableLayout: 'fixed' }}>
                  <thead>
                    <tr>
                      <th style={{ padding: '0.75rem 0.4rem', textAlign: 'center', width: '40px' }}>
                        <input
                          type="checkbox"
                          checked={isAllSelected}
                          onChange={toggleSelectAll}
                          title="انتخاب همه والت‌ها"
                        />
                      </th>
                      <th style={{ width: '70px', textAlign: 'center', color: '#fafafa' }}>ایندکس</th>
                      <th style={{ width: '28%', color: '#fafafa' }}>آدرس واریز مشتری</th>
                      <th style={{ width: '18%', textAlign: 'center', color: '#fafafa' }}>موجودی {nativeCoin}</th>
                      <th style={{ width: '18%', textAlign: 'center', color: '#fafafa' }}>موجودی USDT</th>
                      <th style={{ width: '16%', textAlign: 'center', color: '#fafafa' }}>وضعیت سوئیپ</th>
                      <th style={{ width: '130px', textAlign: 'center', color: '#fafafa' }}>عملیات ریبالانس</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wallets.map((w, idx) => {
                      const nativeB = w.native_balance !== undefined ? w.native_balance : w.bnb_balance;
                      const isSelected = selectedIndexes.includes(w.derivation_index);
                      return (
                        <tr
                          key={w.id || w.derivation_index}
                          style={{
                            backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.05)' : undefined
                          }}
                        >
                          <td style={{ textAlign: 'center' }}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectWallet(w.derivation_index)}
                            />
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#fafafa' }}>
                              #{w.derivation_index}
                            </span>
                          </td>
                          <td style={{ textAlign: 'left' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'flex-start' }}>
                              <span
                                dir="ltr"
                                style={{
                                  fontFamily: 'var(--font-mono)',
                                  fontSize: '0.78rem',
                                  color: '#fafafa'
                                }}
                                title={w.address}
                              >
                                {w.address ? `${w.address.slice(0, 8)}...${w.address.slice(-6)}` : '-'}
                              </span>
                              <button
                                className="copy-icon-btn"
                                onClick={() => {
                                  navigator.clipboard.writeText(w.address);
                                  onShowToast?.('آدرس کامل کپی شد', 'success');
                                }}
                                title="کپی آدرس کامل"
                              >
                                <Copy size={11} />
                              </button>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span
                              dir="ltr"
                              style={{
                                fontFamily: 'var(--font-mono)',
                                color: '#fafafa',
                                fontSize: '0.8rem',
                                fontWeight: 600
                              }}
                            >
                              {nativeB.toFixed(6)} {nativeCoin}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span
                              dir="ltr"
                              style={{
                                fontFamily: 'var(--font-mono)',
                                color: '#fafafa',
                                fontSize: '0.8rem',
                                fontWeight: 600
                              }}
                            >
                              {w.usdt_balance.toFixed(2)} USDT
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {w.sweep_status === 'READY_USDT' ? (
                              <span className="inv-status-badge status-PAID" style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}>
                                آماده ریبالانس USDT
                              </span>
                            ) : w.sweep_status === 'READY_NATIVE' ? (
                              <span className="inv-status-badge status-PAID" style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}>
                                آماده ریبالانس {nativeCoin}
                              </span>
                            ) : w.sweep_status === 'NEED_GAS' ? (
                              <span className="inv-status-badge status-PENDING" style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}>
                                نیازمند گس
                              </span>
                            ) : (
                              <span className="inv-status-badge" style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem', background: '#27272a', color: '#71717a' }}>
                                خالی
                              </span>
                            )}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              className="btn-sim-action"
                              onClick={() => handleOpenSweep(w)}
                              style={{
                                padding: '0.35rem 0.75rem',
                                fontSize: '0.75rem',
                                background: (nativeB > 0.0005 || w.usdt_balance > 0) ? '#fafafa' : '#18181b',
                                color: (nativeB > 0.0005 || w.usdt_balance > 0) ? '#09090b' : '#71717a',
                                borderColor: '#27272a',
                                fontWeight: (nativeB > 0.0005 || w.usdt_balance > 0) ? 600 : 400,
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <span>ریبالانس</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* TON Master Treasury Section */}
      {activeNetworkTab === 'ton' && (
        <div className="card-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem', flexWrap: 'wrap', gap: '0.8rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', color: '#fafafa', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Layers size={18} style={{ color: '#fafafa' }} />
                خزانه‌داری متمرکز شبکه گرام (TON Master Treasury & Memo Routing)
              </h3>
              <span style={{ fontSize: '0.82rem', color: '#fafafa', marginTop: '0.2rem', display: 'block' }}>
                آدرس خزانه رسمی: <strong style={{ fontFamily: 'monospace', color: '#fafafa' }}>{tonData?.treasury_address || 'در حال دریافت...'}</strong>
              </span>
            </div>

            <button
              className="btn-sim-action"
              onClick={() => loadData(true, 'ton')}
              disabled={refreshing || loading}
              style={{ padding: '0.55rem 0.9rem' }}
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              استعلام زنده نود TON
            </button>
          </div>

          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-title" style={{ color: '#fafafa' }}>موجودی زنده در نود TON</div>
              <div className="stat-val" dir="ltr" style={{ color: '#fafafa' }}>
                {(tonData?.balance_ton || 0).toLocaleString('en-US', { maximumFractionDigits: 4 })}{' '}
                <span style={{ fontSize: '0.82rem', fontWeight: 400, color: '#fafafa' }}>GRAM</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-title" style={{ color: '#fafafa' }}>کل تراکنش‌ها / مموها</div>
              <div className="stat-val" style={{ color: '#fafafa' }}>
                {tonData?.total_invoices || 0}{' '}
                <span style={{ fontSize: '0.82rem', color: '#fafafa', fontWeight: 400 }}>تراکنش</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-title" style={{ color: '#fafafa' }}>تسویه‌شده در خزانه</div>
              <div className="stat-val" style={{ color: '#fafafa', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ color: '#fafafa' }}>{tonData?.paid_invoices || 0}</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 400, color: '#fafafa' }}>فاکتور</span>
                <CheckCircle2 size={16} style={{ color: '#fafafa' }} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-title" style={{ color: '#fafafa' }}>کل واریزی تسویه‌شده</div>
              <div className="stat-val" dir="ltr" style={{ color: '#fafafa' }}>
                {(tonData?.total_collected_ton || 0).toFixed(4)}{' '}
                <span style={{ fontSize: '0.82rem', fontWeight: 400, color: '#fafafa' }}>GRAM</span>
              </div>
            </div>
          </div>

          {/* TON Invoices Table */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#a1a1aa' }}>
              در حال دریافت تراکنش‌های خزانه‌داری TON...
            </div>
          ) : !tonData?.items || tonData.items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.5rem', color: '#a1a1aa' }}>
              هنوز فاکتوری در شبکه TON صادر نشده است.
            </div>
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'right', color: '#fafafa' }}>شناسه ممو (Memo)</th>
                    <th style={{ textAlign: 'center', color: '#fafafa' }}>مبلغ (GRAM)</th>
                    <th style={{ textAlign: 'center', color: '#fafafa' }}>مبلغ دلاری</th>
                    <th style={{ textAlign: 'center', color: '#fafafa' }}>وضعیت واریز</th>
                    <th style={{ textAlign: 'center', color: '#fafafa' }}>زمان ایجاد</th>
                  </tr>
                </thead>
                <tbody>
                  {tonData.items.map((item, idx) => (
                    <tr key={item.id}>
                      <td style={{ textAlign: 'right' }}>
                        <span dir="ltr" style={{ fontFamily: 'var(--font-mono)', color: '#fafafa', fontWeight: 600 }}>
                          {item.memo || '-'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span dir="ltr" style={{ fontFamily: 'var(--font-mono)', color: '#fafafa', fontSize: '0.82rem' }}>
                          {item.crypto_amount} GRAM
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span dir="ltr" style={{ fontWeight: 600, fontSize: '0.82rem', color: '#fafafa' }}>
                          ${item.amount_usd}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {item.status === 'PAID' ? (
                          <span className="inv-status-badge status-PAID" style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}>
                            <CheckCircle2 size={12} />
                            <span>تسویه‌شده</span>
                          </span>
                        ) : (
                          <span className="inv-status-badge status-PENDING" style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}>
                            <Clock size={12} />
                            <span>در انتظار</span>
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span dir="ltr" style={{ color: '#fafafa', fontWeight: 600, fontSize: '0.78rem', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                          {formatTehranDateTime(item.created_at)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Single Multi-Vault Sweep Modal */}
      <Dialog
        open={!!selectedWallet}
        onOpenChange={(open) => !open && handleCloseSingleSweep()}
        className="max-w-2xl"
      >
        <DialogContent
          className="max-w-2xl max-h-[92vh] overflow-y-auto border-zinc-800 bg-zinc-950 p-6 text-zinc-100"
          onClose={handleCloseSingleSweep}
        >
          {selectedWallet && (
            <>
              <DialogHeader className="mb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200">
                    <Split className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold text-zinc-100">
                      ریبالانس دارایی به چند مقصد
                    </DialogTitle>
                    <DialogDescription className="text-xs text-zinc-400 mt-1">
                      شبکه {activeNetworkTab.toUpperCase()} • تفکیک درصدی همزمان
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {/* Wallet Info Banner */}
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3 mb-4 text-xs space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-zinc-300">
                    <span>آدرس مبدأ: </span>
                    <strong className="font-mono text-zinc-100 font-medium" dir="ltr">{selectedWallet.address}</strong>
                  </div>
                  <Badge variant="outline" className="text-xs font-mono text-zinc-400 bg-zinc-900 border-zinc-800">
                    ایندکس #{selectedWallet.derivation_index}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-zinc-400">
                  <span>موجودی {nativeCoin}: <strong className="font-mono text-zinc-100">{(selectedWallet.native_balance || selectedWallet.bnb_balance || 0).toFixed(6)}</strong></span>
                  <span>موجودی تتر: <strong className="font-mono text-emerald-400">{(selectedWallet.usdt_balance || 0).toFixed(2)} USDT</strong></span>
                </div>
              </div>

              {/* Asset Selection */}
              <div className="mb-4 space-y-1.5">
                <label className="text-xs font-medium text-zinc-300">انتخاب دارایی جهت ریبالانس:</label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={sweepAsset === 'USDT' ? "default" : "outline"}
                    onClick={() => handleAssetChange('USDT')}
                    className="h-9 text-xs"
                  >
                    تتر (USDT)
                  </Button>
                  <Button
                    type="button"
                    variant={sweepAsset === nativeCoin ? "default" : "outline"}
                    onClick={() => handleAssetChange(nativeCoin)}
                    className="h-9 text-xs"
                  >
                    کوین بومی ({nativeCoin})
                  </Button>
                </div>
              </div>

              {/* Multi-Vault Destination Configuration */}
              {renderVaultSplitsEditor(sweeping)}

              {/* Operator Mnemonic Input for Zero-Key Security */}
              {renderMnemonicInput(sweeping)}

              {sweepError && (
                <div className="rounded-md border border-red-900/50 bg-red-950/40 p-3 text-xs text-red-300 mb-4">
                  {sweepError}
                </div>
              )}

              <Button
                variant="default"
                onClick={handleExecuteSweep}
                disabled={sweeping || !isVaultConfigValid}
                className="w-full h-10 gap-2 text-xs font-semibold"
              >
                {sweeping ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    در حال امضا و ریبالانس آنچین به {vaultSplits.length} مقصد...
                  </>
                ) : (
                  <>
                    <Split className="h-4 w-4" />
                    اجرای آنچین ریبالانس ({vaultSplits.length} مقصد: {vaultSplits.map((v) => v.percentage).join('/')}٪)
                  </>
                )}
              </Button>

              {/* Results */}
              {sweepResult && (
                <div className="mt-4 pt-4 border-t border-zinc-800 space-y-3">
                  <h4 className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" /> لاگ موفقیت‌آمیز ریبالانس:
                  </h4>

                  {sweepResult.splits && sweepResult.splits.length > 0 && (
                    <div className="rounded-md border border-emerald-900/30 bg-emerald-950/30 p-3 space-y-1.5">
                      <strong className="text-xs text-emerald-300 block">
                        تفکیک خروجی به خزانه‌ها:
                      </strong>
                      {sweepResult.splits.map((sp, idx) => (
                        <div key={idx} className="flex justify-between text-xs text-zinc-300 font-mono">
                          <span>{sp.label} ({sp.percentage}%):</span>
                          <span className="text-emerald-400 font-semibold">{sp.amount.toFixed(4)} {sweepResult.asset_swept}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {sweepResult.logs.map((log) => (
                      <div key={log.step} className="rounded border border-zinc-800/80 bg-zinc-900/40 p-2 text-xs">
                        <div className="flex justify-between items-center">
                          <strong className="text-zinc-200">مرحله {log.step}: {log.title}</strong>
                          <span className="text-emerald-400 text-[11px] font-medium">{log.status}</span>
                        </div>
                        <p className="my-1 text-zinc-400 text-[11px]">{log.description}</p>
                        {log.tx_hash && (
                          <a
                            href={getTxExplorerUrl(log.tx_hash)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-zinc-400 hover:text-zinc-200 font-mono text-[11px]"
                            dir="ltr"
                          >
                            Tx: {log.tx_hash.slice(0, 22)}...
                          </a>
                        )}
                      </div>
                    ))}
                  </div>

                  <Button
                    variant="outline"
                    onClick={handleCloseSingleSweep}
                    className="w-full h-9 text-xs mt-3 border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                  >
                    بستن پنجره
                  </Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Batch Many-to-Many Rebalance Modal */}
      <Dialog
        open={showBatchModal}
        onOpenChange={(open) => !batchProgress.running && !open && handleCloseBatchModal()}
        className="max-w-2xl"
      >
        <DialogContent
          className="max-w-2xl max-h-[92vh] overflow-y-auto border-zinc-800 bg-zinc-950 p-6 text-zinc-100"
          onClose={!batchProgress.running ? handleCloseBatchModal : undefined}
        >
          <DialogHeader className="mb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200">
                <Split className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-zinc-100">
                  ریبالانس دسته‌جمعی دارایی‌ها
                </DialogTitle>
                <DialogDescription className="text-xs text-zinc-400 mt-1">
                  شبکه {activeNetworkTab.toUpperCase()} • تفکیک همزمان {selectedIndexes.length} والت انتخابی
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Target Vaults Configuration */}
          {renderVaultSplitsEditor(batchProgress.running)}

          {/* Operator Mnemonic Input for Zero-Key Security */}
          {renderMnemonicInput(batchProgress.running)}

          {!batchProgress.running && !batchProgress.completed && (
            <Button
              variant="default"
              onClick={handleExecuteBatchSweep}
              disabled={!isVaultConfigValid}
              className="w-full h-10 text-xs font-semibold gap-2"
            >
              <Split className="h-4 w-4" />
              شروع عملیات ریبالانس دسته‌جمعی ({vaultSplits.length} مقصد: {vaultSplits.map((v) => v.percentage).join('/')}٪)
            </Button>
          )}

          {/* Progress / Logs */}
          {batchProgress.running && (
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-xs text-zinc-300 font-medium">
                <span>در حال پردازش: والت {batchProgress.currentStep} از {batchProgress.totalSteps}...</span>
                <span className="font-mono">{Math.round((batchProgress.currentStep / batchProgress.totalSteps) * 100)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-zinc-200 transition-all duration-300"
                  style={{ width: `${Math.round((batchProgress.currentStep / batchProgress.totalSteps) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {batchProgress.logs.length > 0 && (
            <div className="mt-4 max-h-48 overflow-y-auto space-y-2 rounded-md border border-zinc-800 bg-zinc-900/40 p-2">
              {batchProgress.logs.map((log, lIdx) => (
                <div key={lIdx} className="rounded border border-zinc-800/80 bg-zinc-950/60 p-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className={log.success ? "text-emerald-400" : "text-red-400"}>
                      {log.message}
                    </span>
                    {log.txHash && (
                      <a
                        href={getTxExplorerUrl(log.txHash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-zinc-400 hover:text-zinc-200 font-mono text-[11px]"
                        dir="ltr"
                      >
                        Tx: {log.txHash.slice(0, 10)}...
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {batchProgress.completed && (
            <div className="mt-4 space-y-3">
              {batchProgress.logs.every((l) => l.success) && batchProgress.logs.length > 0 ? (
                <div className="rounded-md border border-emerald-900/40 bg-emerald-950/60 p-3 text-center text-xs font-semibold text-emerald-300 flex items-center justify-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  تمام {batchProgress.logs.length} والت با موفقیت به {vaultSplits.length} مقصد تفکیک شدند!
                </div>
              ) : (
                <div className="rounded-md border border-red-900/50 bg-red-950/50 p-3 text-center text-xs font-semibold text-red-300 space-y-1">
                  <div className="flex items-center justify-center gap-2 text-red-400">
                    <AlertTriangle className="h-4 w-4 text-red-400" />
                    <span>
                      {batchProgress.logs.filter((l) => l.success).length === 0
                        ? 'عملیات ریبالانس با خطا متوقف شد (هیچ انتقالی انجام نشد).'
                        : `${batchProgress.logs.filter((l) => l.success).length} والت انجام شد، اما به دلیل خطا در ادامه متوقف گردید.`}
                    </span>
                  </div>
                  {batchProgress.errorReason && (
                    <p className="text-[11px] text-red-400 font-normal">
                      {batchProgress.errorReason}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2">
                {(!batchProgress.logs.every((l) => l.success) || batchProgress.hasError) && (
                  <Button
                    variant="default"
                    onClick={handleRetryBatch}
                    className="flex-1 h-9 text-xs gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-medium"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    تلاش مجدد (ویرایش و اجرای دوباره)
                  </Button>
                )}

                <Button
                  variant="outline"
                  onClick={handleCloseBatchModal}
                  className={cn(
                    "h-9 text-xs border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800",
                    (!batchProgress.logs.every((l) => l.success) || batchProgress.hasError) ? "w-32" : "w-full"
                  )}
                >
                  بستن پنجره گزارش
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
