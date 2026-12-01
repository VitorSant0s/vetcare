package br.ufba.vetcare.domain

/**
 * Etapa operacional do animal no dia do atendimento.
 *
 * Independente de [StatusConsulta]: o status diz se a consulta está agendada,
 * realizada ou cancelada; a etapa diz onde o animal está na recepção.
 * Nula enquanto o tutor ainda não chegou.
 */
enum class EtapaTriagem {
    CHEGOU,
    AGUARDANDO,
    ATENDENDO,
    PRONTO,
}
