package br.ufba.vetcare.domain.repository

import br.ufba.vetcare.domain.Alerta
import br.ufba.vetcare.domain.EtapaTriagem
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository

interface AlertaRepository : JpaRepository<Alerta, Long> {
    @EntityGraph(attributePaths = ["consulta", "consulta.animal", "consulta.tutor"])
    fun findTop50ByOrderByCriadoEmDesc(): List<Alerta>

    fun countByLidoEmIsNull(): Long

    @EntityGraph(attributePaths = ["consulta", "consulta.animal", "consulta.tutor"])
    fun findByLidoEmIsNull(): List<Alerta>

    fun existsByConsultaIdAndEtapa(consultaId: Long, etapa: EtapaTriagem): Boolean
}
