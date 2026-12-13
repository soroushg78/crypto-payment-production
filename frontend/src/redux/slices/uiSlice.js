import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  activeTab: 'rebalance',
  activeNetwork: 'bsc',
  autoRefresh: true,
}

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setActiveTab: (state, action) => {
      state.activeTab = action.payload
    },
    setActiveNetwork: (state, action) => {
      state.activeNetwork = action.payload
    },
    toggleAutoRefresh: (state) => {
      state.autoRefresh = !state.autoRefresh
    },
  },
})

export const { setActiveTab, setActiveNetwork, toggleAutoRefresh } = uiSlice.actions
export default uiSlice.reducer

