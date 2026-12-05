
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

interface DatasetContextType {
  activeDatasetId: number
  setActiveDatasetId: (datasetId: number) => void
}

const DatasetContext = createContext<DatasetContextType | undefined>(
  undefined
)

interface DatasetProviderProps {
  children: ReactNode
}

export function DatasetProvider({ children }: DatasetProviderProps) {
  const [activeDatasetId, setActiveDatasetIdState] = useState<number>(() => {
    const savedDatasetId = localStorage.getItem('churniq_active_dataset')

    if (!savedDatasetId) return 1

    const parsedId = Number(savedDatasetId)

    return Number.isInteger(parsedId) && parsedId > 0
      ? parsedId
      : 1
  })

  useEffect(() => {
    localStorage.setItem(
      'churniq_active_dataset',
      String(activeDatasetId)
    )
  }, [activeDatasetId])

  function setActiveDatasetId(datasetId: number) {
    if (!Number.isInteger(datasetId) || datasetId < 1) {
      return
    }

    setActiveDatasetIdState(datasetId)
  }

  return (
    <DatasetContext.Provider
      value={{
        activeDatasetId,
        setActiveDatasetId,
      }}
    >
      {children}
    </DatasetContext.Provider>
  )
}

export function useDataset() {
  const context = useContext(DatasetContext)

  if (!context) {
    throw new Error(
      'useDataset must be used inside DatasetProvider'
    )
  }

  return context
}
