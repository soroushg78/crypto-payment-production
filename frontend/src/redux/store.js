import { configureStore } from '@reduxjs/toolkit'
import uiReducer from './slices/uiSlice'
import networkReducer from './slices/networkSlice'

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    network: networkReducer,
  },
})

export default store

