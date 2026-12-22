import { useContext } from 'react'
import { ClassContext } from '../context/contexts'

export function useClass() {
  const context = useContext(ClassContext)
  if (!context) {
    throw new Error('useClass phải được sử dụng bên trong ClassProvider')
  }
  return context
}
