import { Construction, Droplets, Lightbulb, Trash2, Trees } from 'lucide-react'

export const priorities = ['Urgente', 'Alta', 'Média', 'Baixa', 'Sem prioridade'] as const
export const statuses = ['Pendente', 'Em análise', 'Validada', 'Encaminhada', 'Em andamento', 'Concluída', 'Cancelada', 'Status não reconhecido'] as const
export type Status = typeof statuses[number]

export const categories = {
  'Iluminação': Lightbulb,
  'Pavimentação': Construction,
  'Limpeza urbana': Trash2,
  'Drenagem': Droplets,
  'Áreas verdes': Trees,
}

export interface Activity {
  id: string
  title: string
  category: string
  apiId?: number
  assignedTeams?: string[]
  apiStatus?: string
  priority: typeof priorities[number]
  status: Status
  location: string
  address?: string
  routeAddress?: string
  openedAt?: string
  completedAt?: string
  coordinates: [number, number] | null
  description: string
}

export const activities: Activity[] = [
  { id: 'CA-1048', address: 'Rua do Mercado, 120 · Centro · Sumé-PB', openedAt: '2026-11-28T08:30:00-03:00', assignedTeams: ['Iluminação pública'], title: 'Poste sem iluminação', category: 'Iluminação', priority: 'Alta', status: 'Pendente', location: 'Centro · Sumé-PB', coordinates: [-7.6701, -36.8826], description: 'Verificar a luminária próxima à calçada e sinalizar a área durante o atendimento.' },
  { id: 'CA-1046', title: 'Buraco na via', category: 'Pavimentação', priority: 'Alta', status: 'Em andamento', location: 'Centro · Sumé-PB', coordinates: [-7.6693, -36.8843], description: 'Avaliar o trecho da pista, registrar a extensão do dano e sinalizar o local.' },
  { id: 'CA-1042', address: 'Praça José Américo, Centro, Sumé-PB', routeAddress: 'Praça José Américo, Centro, Sumé-PB, Brasil', title: 'Recolhimento de resíduos', category: 'Limpeza urbana', priority: 'Média', status: 'Pendente', location: 'Área urbana · Sumé-PB', coordinates: null, description: 'Recolher os resíduos acumulados junto ao meio-fio e liberar a passagem de pedestres.' },
  { id: 'CA-1039', title: 'Bueiro obstruído', category: 'Drenagem', priority: 'Média', status: 'Em andamento', location: 'Área urbana · Sumé-PB', coordinates: [-7.6679, -36.8803], description: 'Inspecionar a caixa de drenagem e remover resíduos da grelha.' },
  { id: 'CA-1035', title: 'Poda de galhos baixos', category: 'Áreas verdes', priority: 'Baixa', status: 'Pendente', location: 'Local não informado', coordinates: null, description: 'Descrição não informada' },
  { id: 'CA-1028', openedAt: '2026-11-26T09:00:00-03:00', completedAt: '2026-11-27T11:30:00-03:00', title: 'Limpeza de calçada', category: 'Limpeza urbana', priority: 'Baixa', status: 'Concluída', location: 'Centro · Sumé-PB', coordinates: [-7.6688, -36.8817], description: 'A equipe concluiu a limpeza da passagem no trecho sinalizado.' },
]

