import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  rates: {},
  lastRateUpdate: null,
}

export const networkSlice = createSlice({
  name: 'network',
  initialState,
  reducers: {
    setRates: (state, action) => {
      state.rates = action.payload
      state.lastRateUpdate = Date.now()
    },
  },
})

export const { setRates } = networkSlice.actions
export default networkSlice.reducer

