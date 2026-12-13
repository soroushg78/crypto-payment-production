import React from 'react';

export default function NetworkSelector({
  networks = [],
  selectedNetworkId,
  onChangeNetwork,
  currencies = [],
  selectedCurrencyId,
  onChangeCurrency,
  loadingNetworks,
  loadingCurrencies
}) {
  return (
    <div className="space-y-5">
      {/* دراپ‌داون انتخاب شبکه */}
      <div>
        <label className="selector-label">
          انتخاب شبکه بلاکچین (Blockchain Network):
        </label>
        <select
          className="input-custom"
          style={{ cursor: 'pointer', appearance: 'auto', background: '#18181b', color: '#fafafa' }}
          value={selectedNetworkId || ''}
          onChange={(e) => onChangeNetwork(e.target.value)}
          disabled={loadingNetworks}
        >
          <option value="">
            {loadingNetworks ? 'در حال بارگذاری شبکه‌ها...' : '-- لطفاً یک شبکه را انتخاب کنید --'}
          </option>
          {networks.map((net) => (
            <option key={net.id} value={net.id}>
              {net.name}
            </option>
          ))}
        </select>
      </div>

      {/* دراپ‌داون انتخاب کارنسی */}
      <div>
        <label className="selector-label">
          انتخاب ارز پرداختی (Currency):
        </label>
        <select
          className="input-custom"
          style={{
            cursor: !selectedNetworkId ? 'not-allowed' : 'pointer',
            appearance: 'auto',
            background: '#18181b',
            color: '#fafafa',
            opacity: !selectedNetworkId ? 0.6 : 1
          }}
          value={selectedCurrencyId || ''}
          onChange={(e) => onChangeCurrency(e.target.value)}
          disabled={!selectedNetworkId || loadingCurrencies}
        >
          {!selectedNetworkId ? (
            <option value="">-- ابتدا شبکه بلاکچین را در بالا انتخاب کنید --</option>
          ) : loadingCurrencies ? (
            <option value="">در حال دریافت ارزهای شبکه...</option>
          ) : currencies.length === 0 ? (
            <option value="">ارزی برای این شبکه یافت نشد</option>
          ) : (
            <>
              <option value="">-- لطفاً ارز پرداختی را انتخاب کنید --</option>
              {currencies.map((curr) => (
                <option key={curr.id} value={curr.id}>
                  {curr.symbol} {curr.contract_address ? '(توکن)' : '(کوین اصلی)'}
                </option>
              ))}
            </>
          )}
        </select>
      </div>
    </div>
  );
}
