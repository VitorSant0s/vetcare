export type Perfil = 'ADMINISTRADOR' | 'RECEPCIONISTA' | 'VETERINARIO'

export interface Usuario {
  id: number
  nome: string
  email: string
  perfil: Perfil
  perfilDescricao: string
  ativo: boolean
  crmv?: string | null
  especialidade?: string | null
  criadoEm: string
}

export interface Tutor {
  id: number
  nome: string
  cpf: string
  email: string
  telefone: string
  endereco?: string | null
  ativo?: boolean
  portalConfigurado?: boolean
  primeiroAcesso?: boolean
  consentimentoEm?: string | null
  consentimentoVersao?: string | null
  anonimizado?: boolean
  criadoEm: string
}

export interface Animal {
  id: number
  nome: string
  especie: string
  raca?: string | null
  sexo?: string | null
  dataNascimento?: string | null
  tutorId: number
  tutorNome: string
  ativo: boolean
}

export interface Veterinario {
  id: number
  nome: string
  email: string
  perfil: Perfil
  perfilDescricao: string
  crmv?: string | null
  especialidade?: string | null
  ativo: boolean
  criadoEm: string
}

export interface HorarioVeterinario {
  id: number
  diaSemana: number
  inicio: string
  fim: string
  ativo: boolean
}

export interface HorariosVeterinario {
  veterinarioId: number
  veterinarioNome: string
  usaPadrao: boolean
  janelas: HorarioVeterinario[]
}

export interface HorarioVeterinarioPayload {
  diaSemana: number
  inicio: string
  fim: string
  ativo: boolean
}

export type EtapaTriagem = 'CHEGOU' | 'AGUARDANDO' | 'ATENDENDO' | 'PRONTO'

export interface Consulta {
  id: number
  animalId: number
  animalNome: string
  tutorId: number
  tutorNome: string
  veterinarioId: number
  veterinarioNome: string
  dataHora: string
  status: 'AGENDADA' | 'CANCELADA' | 'REALIZADA'
  etapa?: EtapaTriagem | null
  etapaEm?: string | null
  observacoes?: string | null
  motivoCancelamento?: string | null
  canceladaEm?: string | null
}

export interface Alerta {
  id: number
  consultaId: number
  animalNome: string
  tutorNome: string
  etapa: EtapaTriagem
  mensagem: string
  criadoEm: string
  lido: boolean
  lidoEm?: string | null
}

export interface VeterinarioPublico {
  id: number
  nome: string
  especialidade?: string | null
}

export interface HorarioDisponivel {
  hora: string
  disponivel: boolean
}

export interface EventoPrevisto {
  tipo: 'CONSULTA' | 'VACINA'
  texto: string
  origem: 'NOVO' | 'FILA'
}

export interface GrupoNotificacao {
  tutorId: number
  tutorNome: string
  destinatario: string
  assunto: string
  corpo: string
  eventos: EventoPrevisto[]
  novos: number
  naFila: number
}

export interface PreviaNotificacao {
  grupos: GrupoNotificacao[]
  totalNovos: number
  totalNaFila: number
  totalEnvios: number
}

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface ErroApi {
  status: number
  erro: string
  mensagem: string
  campos?: Record<string, string>
}

export interface Prescricao {
  id: number
  medicamento: string
  dosagem?: string | null
  frequencia?: string | null
  duracao?: string | null
  orientacoes?: string | null
}

export interface Atendimento {
  id: number
  consultaId: number
  animalId: number
  animalNome: string
  veterinarioId: number
  veterinarioNome: string
  dataHora: string
  anamnese?: string | null
  diagnostico: string
  procedimentos?: string | null
  observacoes?: string | null
  prescricoes: Prescricao[]
  criadoEm: string
}

export interface Vacinacao {
  id: number
  animalId: number
  animalNome: string
  veterinarioId?: number | null
  veterinarioNome?: string | null
  tipoVacina: string
  lote?: string | null
  dataAplicacao: string
  proximaDose?: string | null
  observacoes?: string | null
  criadoEm: string
}

export interface Prontuario {
  animal: Animal
  tutor: Tutor
  atendimentos: Atendimento[]
  vacinacoes: Vacinacao[]
  consultas: Consulta[]
}

export type FormaPagamento = 'DINHEIRO' | 'PIX' | 'CARTAO_CREDITO' | 'CARTAO_DEBITO' | 'CONVENIO'
export type StatusPagamento = 'PAGO' | 'PENDENTE' | 'CANCELADO'

export interface Pagamento {
  id: number
  tutorId: number
  tutorNome: string
  consultaId?: number | null
  consultaDescricao?: string | null
  valor: number
  formaPagamento: FormaPagamento
  formaPagamentoDescricao: string
  status: StatusPagamento
  dataPagamento: string
  observacoes?: string | null
  criadoEm: string
}

export interface ConfiguracaoPagamentoVeterinario {
  veterinarioId: number
  veterinarioNome: string
  configurado: boolean
  metodos: FormaPagamento[]
  pixAtivo: boolean
  pixChave?: string | null
  pixNome?: string | null
  pixCidade?: string | null
}

export interface ConfiguracaoPagamentoPayload {
  metodos: FormaPagamento[]
  pixChave?: string | null
  pixNome?: string | null
  pixCidade?: string | null
}

export interface PixCobranca {
  consultaId: number
  veterinarioId: number
  veterinarioNome: string
  valor: number
  chave: string
  nome: string
  cidade: string
  txid: string
  payload: string
}

export interface FormaTotal {
  forma: FormaPagamento
  descricao: string
  total: number
  quantidade: number
}

export interface DashboardFinanceiro {
  inicio: string
  fim: string
  totalRecebido: number
  quantidadePagamentos: number
  ticketMedio: number
  atendimentos: number
  porForma: FormaTotal[]
}

export interface RelatorioResumo {
  inicio: string
  fim: string
  consultasTotal: number
  consultasAgendadas: number
  consultasRealizadas: number
  consultasCanceladas: number
  atendimentos: number
  animaisCadastrados: number
  animaisNovos: number
  vacinasAplicadas: number
  totalRecebido: number
  porForma: FormaTotal[]
}

export interface Notificacao {
  id: number
  tutorId: number
  tutorNome: string
  tipo: 'CONSULTA' | 'VACINA'
  canal: string
  destinatario: string
  mensagem: string
  status: 'PENDENTE' | 'ENVIADA' | 'FALHA'
  erro?: string | null
  criadoEm: string
  enviadoEm?: string | null
  lote?: string | null
}

export interface SolicitacaoAgendamento {
  id: number
  tutorId: number
  tutorNome: string
  animalId: number
  animalNome: string
  veterinarioId?: number | null
  veterinarioNome?: string | null
  dataPreferida: string
  motivo?: string | null
  status: 'PENDENTE' | 'APROVADA' | 'RECUSADA' | 'CANCELADA'
  observacaoResposta?: string | null
  consultaId?: number | null
  criadoEm: string
  analisadoEm?: string | null
}

export interface PacienteClinico {
  animal: Animal
  ultimaConsulta?: string | null
  totalConsultas: number
  proximaVacina?: string | null
  tipoVacina?: string | null
  vacinaAtrasada: boolean
}

export interface CompartilhamentoProntuario {
  id: number
  animalId: number
  animalNome: string
  codigo: string
  expiraEm: string
  criadoEm: string
  criadoPorNome: string
}

export interface Auditoria {
  id: number
  usuarioEmail?: string | null
  acao: string
  entidade?: string | null
  entidadeId?: number | null
  detalhes?: string | null
  ip?: string | null
  criadoEm: string
}

export interface BloqueioAgenda {
  id: number
  veterinarioId: number
  veterinarioNome: string
  data: string
  motivo: string
  criadoEm: string
  consultasCanceladas: number
}
