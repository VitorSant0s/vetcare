-- A etapa "A receber" saiu do quadro: o financeiro cuida da cobrança.
-- Consultas que estavam nela passam para PRONTO (alta), última etapa operacional.
update consultas
set etapa = 'PRONTO'
where etapa = 'A_RECEBER';
