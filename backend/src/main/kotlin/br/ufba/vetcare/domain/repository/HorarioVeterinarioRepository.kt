package br.ufba.vetcare.domain.repository

import br.ufba.vetcare.domain.HorarioVeterinario
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param

interface HorarioVeterinarioRepository : JpaRepository<HorarioVeterinario, Long> {
    fun existsByVeterinarioId(veterinarioId: Long): Boolean

    fun existsByVeterinarioIdAndAtivoTrue(veterinarioId: Long): Boolean

    fun findByVeterinarioIdOrderByDiaSemanaAscHoraInicioAsc(veterinarioId: Long): List<HorarioVeterinario>

    fun findByVeterinarioIdAndAtivoTrueOrderByDiaSemanaAscHoraInicioAsc(
        veterinarioId: Long,
    ): List<HorarioVeterinario>

    fun findByVeterinarioIdAndDiaSemanaAndAtivoTrueOrderByHoraInicioAsc(
        veterinarioId: Long,
        diaSemana: Int,
    ): List<HorarioVeterinario>

    fun findByAtivoTrue(): List<HorarioVeterinario>

    @Modifying
    @Query("delete from HorarioVeterinario h where h.veterinario.id = :veterinarioId")
    fun deleteByVeterinarioId(@Param("veterinarioId") veterinarioId: Long)
}
