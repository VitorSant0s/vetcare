-- Etapa de triagem: onde o animal está na recepção, independente do status da consulta.
alter table consultas
    add column etapa varchar(20);

alter table consultas
    add column etapa_em timestamp with time zone;
