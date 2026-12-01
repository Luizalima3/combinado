package br.edu.ifpb.combinado.service;

import br.edu.ifpb.combinado.dto.CancelamentoDTO;
import br.edu.ifpb.combinado.dto.CombinadoDTO;
import br.edu.ifpb.combinado.dto.CombinadoResumoDTO;
import br.edu.ifpb.combinado.dto.CombinadoHistoricoDTO;
import br.edu.ifpb.combinado.model.Combinado;
import br.edu.ifpb.combinado.model.CombinadoHistorico;
import br.edu.ifpb.combinado.model.Convite;
import br.edu.ifpb.combinado.model.ConviteHistorico;
import br.edu.ifpb.combinado.model.Notificacao;
import br.edu.ifpb.combinado.model.Usuario;
import br.edu.ifpb.combinado.model.enums.AcaoCombinadoHistorico;
import br.edu.ifpb.combinado.model.enums.AcaoConvite;
import br.edu.ifpb.combinado.model.enums.StatusConvite;
import br.edu.ifpb.combinado.repository.ConviteHistoricoRepository;
import br.edu.ifpb.combinado.repository.ConviteRepository;
import br.edu.ifpb.combinado.repository.NotificacaoRepository;
import br.edu.ifpb.combinado.security.UsuarioPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import br.edu.ifpb.combinado.model.enums.StatusCombinado;
import br.edu.ifpb.combinado.repository.CombinadoRepository;
import br.edu.ifpb.combinado.repository.CombinadoHistoricoRepository;
import br.edu.ifpb.combinado.repository.ResponsabilidadeRepository;
import br.edu.ifpb.combinado.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class CombinadoService {

    private static final com.fasterxml.jackson.databind.ObjectMapper JSON =
            new com.fasterxml.jackson.databind.ObjectMapper();

    private final CombinadoRepository repository;
    private final CombinadoHistoricoRepository combinadoHistoricoRepository;
    private final ResponsabilidadeRepository responsabilidadeRepository;
    private final HistoricoService historicoService;
    private final UsuarioRepository usuarioRepository;
    private final ConviteRepository conviteRepository;
    private final ConviteHistoricoRepository conviteHistoricoRepository;
    private final NotificacaoRepository notificacaoRepository;

    public CombinadoService(
            CombinadoRepository repository,
            CombinadoHistoricoRepository combinadoHistoricoRepository,
            ResponsabilidadeRepository responsabilidadeRepository,
            HistoricoService historicoService,
            UsuarioRepository usuarioRepository,
            ConviteRepository conviteRepository,
            ConviteHistoricoRepository conviteHistoricoRepository,
            NotificacaoRepository notificacaoRepository
    ) {
        this.repository = repository;
        this.combinadoHistoricoRepository = combinadoHistoricoRepository;
        this.responsabilidadeRepository = responsabilidadeRepository;
        this.historicoService = historicoService;
        this.usuarioRepository = usuarioRepository;
        this.conviteRepository = conviteRepository;
        this.conviteHistoricoRepository = conviteHistoricoRepository;
        this.notificacaoRepository = notificacaoRepository;
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    public List<CombinadoResumoDTO> listarResumos() {
        return listarTodos().stream().map(CombinadoResumoDTO::de).toList();
    }

    @PreAuthorize("isAuthenticated()")
    public List<Combinado> listarTodos() {
        var principal = (UsuarioPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (principal.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"))) {
            return repository.listarGeral();
        }
        return repository.listarVinculados(principal.usuario().getId());
    }

    private void registrarAlteracaoStatus(Combinado combinado, StatusCombinado statusAnterior,
            StatusCombinado statusNovo, String motivo) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UsuarioPrincipal principal)) {
            throw new AccessDeniedException("Autenticação necessária.");
        }
        String descricao = "Status alterado de " + statusAnterior + " para " + statusNovo + ".";
        historicoService.registrar(combinado, principal.usuario(), descricao, motivo,
                AcaoCombinadoHistorico.ALTERACAO_STATUS);
    }

    @PreAuthorize("@combinadoAcesso.podeConsultar(#id, authentication)")
    @Transactional(readOnly = true)
    public CombinadoResumoDTO buscarDetalhes(Long id) {
        return CombinadoResumoDTO.de(buscarPorId(id));
    }

    @PreAuthorize("@combinadoAcesso.podeConsultar(#id, authentication)")
    public Combinado buscarPorId(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Combinado não encontrado com o id: " + id));
    }

    @Transactional(readOnly = true)
    @PreAuthorize("@combinadoAcesso.podeConsultar(#id, authentication)")
    public List<CombinadoHistoricoDTO> buscarHistorico(Long id) {
        return buscarHistorico(id, null, null, null, null);
    }

    @Transactional(readOnly = true)
    @PreAuthorize("@combinadoAcesso.podeConsultar(#id, authentication)")
    public List<CombinadoHistoricoDTO> buscarHistorico(Long id, LocalDate dataInicio, LocalDate dataFim) {
        return buscarHistorico(id, dataInicio, dataFim, null, null);
    }

    @Transactional(readOnly = true)
    @PreAuthorize("@combinadoAcesso.podeConsultar(#id, authentication)")
    public List<CombinadoHistoricoDTO> buscarHistorico(Long id, LocalDate dataInicio, LocalDate dataFim,
            Long autorId) {
        return buscarHistorico(id, dataInicio, dataFim, autorId, null);
    }

    @Transactional(readOnly = true)
    @PreAuthorize("@combinadoAcesso.podeConsultar(#id, authentication)")
    public List<CombinadoHistoricoDTO> buscarHistorico(Long id, LocalDate dataInicio, LocalDate dataFim,
            Long autorId, AcaoCombinadoHistorico tipo) {
        return historicoService.listar(id, dataInicio, dataFim, autorId, tipo);
    }

    @Transactional
    public void ativarSeTodosAceitaram(Combinado combinado) {
        if (combinado.getStatus() != StatusCombinado.AGUARDANDO_CONFIRMACAO
                || combinado.getUsuariosParticipantes().isEmpty()) {
            return;
        }
        var pendentes = ConfirmacaoCombinado.pendentes(combinado, participanteId -> conviteRepository
                .findFirstByCombinadoIdAndDestinatarioIdOrderByDataEnvioDescIdDesc(
                        combinado.getId(), participanteId)
                .map(Convite::getStatus));
        if (!pendentes.isEmpty()) {
            return;
        }

        StatusCombinado statusAnterior = combinado.getStatus();
        combinado.getStatus().validarTransicao(StatusCombinado.ATIVO);
        combinado.setStatus(StatusCombinado.ATIVO);
        combinado.setAceitoEm(LocalDateTime.now());
        combinado.setRecusadoEm(null);
        Combinado salvo = repository.save(combinado);
        registrarAlteracaoStatus(salvo, statusAnterior, salvo.getStatus(), null);
    }

    @Transactional
    public Combinado criar(Combinado combinado) {
        validarCamposObrigatorios(combinado.getTitulo(), combinado.getCategoria(), combinado.getCriadorNome(), combinado.getParticipanteNome());
        validarPrazo(combinado.getDataPrazo());
        return repository.save(combinado);
    }

    @Transactional
    public Combinado criarCombinado(CombinadoDTO dto, Usuario criador) {
        var participantes = new java.util.HashSet<Usuario>();
        if (dto.participantesIds() != null) {
            for (Long participanteId : dto.participantesIds()) {
                if (participanteId == null) {
                    throw new IllegalArgumentException("ID de participante é obrigatório.");
                }
                participantes.add(usuarioRepository.findById(participanteId)
                        .orElseThrow(() -> new IllegalArgumentException("Participante não encontrado: " + participanteId)));
            }
        }
        validarNaoAutoconvite(participantes, criador);
        String nomeParticipantes = participantes.isEmpty() ? dto.participanteNome()
                : participantes.stream().map(Usuario::getNome).sorted().collect(java.util.stream.Collectors.joining(", "));
        var dados = new CombinadoDTO(null, dto.titulo(), dto.descricao(), dto.categoria(), dto.dataPrazo(),
                criador.getNome(), nomeParticipantes, dto.responsabilidades(), dto.status(), dto.participantesIds());
        Combinado combinado = criarCombinado(dados);
        combinado.setCriador(criador);
        combinado.setParticipantesUsuarios(participantes);
        Combinado salvo = repository.save(combinado);
        historicoService.registrar(salvo, criador, "Combinado criado.", AcaoCombinadoHistorico.CRIACAO);
        if (salvo.getStatus() != StatusCombinado.RASCUNHO) {
            dispararConvites(salvo, criador);
        }
        return salvo;
    }

    /** Dispara convites PENDENTE (Task #31058) com histórico e notificação por destinatário. */
    private void dispararConvites(Combinado combinado, Usuario remetente) {
        var participantes = new java.util.HashSet<>(combinado.getUsuariosParticipantes());
        participantes.removeIf(u -> u.getId().equals(combinado.getCriador().getId()));
        for (Usuario destinatario : participantes) {
            Convite convite = new Convite();
            convite.setCombinado(combinado);
            convite.setRemetente(remetente);
            convite.setDestinatario(destinatario);
            convite.setStatus(StatusConvite.PENDENTE);
            conviteRepository.save(convite);
            conviteHistoricoRepository.save(new ConviteHistorico(
                    convite, remetente, AcaoConvite.ENVIO, java.time.Instant.now()));
            notificacaoRepository.save(new Notificacao(
                    destinatario, "Convite para Combinado", "Você foi convidado para o combinado '" + combinado.getTitulo() + "'."));
        }
    }

    @Transactional
    public Combinado criarCombinado(CombinadoDTO dto) {
        // Task #31058: Se for salvar como RASCUNHO, exige apenas o título
        if (dto.status() == StatusCombinado.RASCUNHO) {
            if (!dto.isTituloValido()) {
                throw new IllegalArgumentException("Para salvar como rascunho, o título é obrigatório.");
            }
            Combinado rascunho = new Combinado();
            rascunho.setTitulo(dto.titulo().trim());
            rascunho.setDescricao(dto.descricao());
            rascunho.setCategoria(dto.categoria());
            rascunho.setDataPrazo(dto.dataPrazo());
            rascunho.setCriadorNome(dto.criadorNome() != null ? dto.criadorNome().trim() : "Criador");
            rascunho.setParticipanteNome(dto.participanteNome() != null ? dto.participanteNome().trim() : "");
            rascunho.setResponsabilidades(dto.responsabilidades());
            rascunho.setStatus(StatusCombinado.RASCUNHO);
            return repository.save(rascunho);
        }

        // Validação completa para combinados normais
        validarCamposObrigatorios(dto.titulo(), dto.categoria(), dto.criadorNome(), dto.participanteNome());
        validarPrazo(dto.dataPrazo());

        // Task #31049: Validar integridade dos IDs de participantes, se enviados
        if (dto.participantesIds() != null && !dto.participantesIds().isEmpty()) {
            for (Long idUsuario : dto.participantesIds()) {
                if (!usuarioRepository.existsById(idUsuario)) {
                    throw new IllegalArgumentException("Participante com ID " + idUsuario + " não encontrado.");
                }
            }
        }

        Combinado combinado = new Combinado();
        combinado.setTitulo(dto.titulo().trim());
        combinado.setDescricao(dto.descricao());
        combinado.setCategoria(dto.categoria());
        combinado.setDataPrazo(dto.dataPrazo());
        combinado.setCriadorNome(dto.criadorNome().trim());
        combinado.setParticipanteNome(dto.participanteNome().trim());
        combinado.setResponsabilidades(dto.responsabilidades());
        combinado.setStatus(StatusCombinado.AGUARDANDO_CONFIRMACAO);

        return repository.save(combinado);
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#id, authentication)")
    public Combinado concluir(Long id) {
        Combinado combinado = buscarPorId(id);
        StatusCombinado statusAnterior = combinado.getStatus();
        combinado.getStatus().validarTransicao(StatusCombinado.CONCLUIDO);
        validarTodosAceitaram(combinado);
        combinado.setStatus(StatusCombinado.CONCLUIDO);
        Combinado salvo = repository.save(combinado);
        registrarAlteracaoStatus(salvo, statusAnterior, salvo.getStatus(), null);
        return salvo;
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#id, authentication)")
    public br.edu.ifpb.combinado.dto.CombinadoConclusaoDTO concluirComResposta(Long id) {
        return br.edu.ifpb.combinado.dto.CombinadoConclusaoDTO.de(concluir(id));
    }

    /**
     * US62 - Task #31670: validação "todos aceitaram" para conclusão.
     * DADO que o combinado possui participantes com status pendente ou recusado,
     * QUANDO o criador tentar concluir o combinado,
     * ENTÃO o sistema deve impedir a conclusão e exibir mensagem informando
     * quais participantes ainda não confirmaram.
     */
    private void validarTodosAceitaram(Combinado combinado) {
        List<String> naoConfirmados = ConfirmacaoCombinado.pendentes(combinado, participanteId -> conviteRepository
                        .findFirstByCombinadoIdAndDestinatarioIdOrderByDataEnvioDescIdDesc(
                                combinado.getId(), participanteId)
                        .map(Convite::getStatus));
        if (!naoConfirmados.isEmpty()) {
            throw new ParticipantesPendentesException(
                    "Não é possível concluir o combinado: os seguintes participantes ainda não confirmaram: "
                            + String.join(", ", naoConfirmados) + ".",
                    naoConfirmados);
        }
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#id, authentication)")
    public Combinado cancelar(Long id, CancelamentoDTO dados) {
        Combinado combinado = buscarPorId(id);
        StatusCombinado statusAnterior = combinado.getStatus();
        combinado.getStatus().validarTransicao(StatusCombinado.CANCELADO);
        combinado.setStatus(StatusCombinado.CANCELADO);
        Combinado salvo = repository.save(combinado);
        registrarAlteracaoStatus(salvo, statusAnterior, salvo.getStatus(),
                dados == null ? null : dados.motivoNormalizado());
        return salvo;
    }

    @Transactional(readOnly = true)
    @PreAuthorize("isAuthenticated()")
    public List<CombinadoResumoDTO> listarMeusRascunhos() {
        var principal = (UsuarioPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return repository.findByCriadorIdAndStatusOrderByIdDesc(principal.usuario().getId(), StatusCombinado.RASCUNHO)
                .stream().map(CombinadoResumoDTO::de).toList();
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#id, authentication)")
    public void descartarRascunho(Long id) {
        Combinado combinado = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Combinado não encontrado com o id: " + id));
        if (combinado.getStatus() != StatusCombinado.RASCUNHO) {
            throw new IllegalArgumentException("Somente combinados em rascunho podem ser descartados.");
        }

        var convites = conviteRepository.findByCombinadoId(id);
        for (Convite convite : convites) {
            conviteHistoricoRepository.deleteAll(
                    conviteHistoricoRepository.findByConviteIdOrderByOcorridoEmAscIdAsc(convite.getId()));
        }
        conviteRepository.deleteAll(convites);
        responsabilidadeRepository.deleteAll(responsabilidadeRepository.findByCombinadoIdOrderByIdAsc(id));
        combinadoHistoricoRepository.deleteAll(
                combinadoHistoricoRepository.findByCombinadoIdOrderByOcorridoEmAscIdAsc(id));
        repository.delete(combinado);
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#id, authentication)")
    public CombinadoResumoDTO atualizar(Long id, CombinadoDTO dados) {
        Combinado combinado = buscarPorId(id);
        // US63 - Task #31673: verificação de status antes de permitir update do Combinado.
        // DADO que o combinado está com status "Ativo" (ou já concluído/cancelado),
        // QUANDO o usuário tentar editar título, descrição, categoria, prazo ou participantes,
        // ENTÃO o sistema deve bloquear a edição e informar que o combinado não pode mais ser alterado.
        if (combinado.getStatus() != StatusCombinado.RASCUNHO
                && combinado.getStatus() != StatusCombinado.AGUARDANDO_CONFIRMACAO) {
            throw new CombinadoNaoEditavelException(
                    "Este combinado não pode mais ser alterado (status atual: "
                            + combinado.getStatus() + ").");
        }
        if (dados == null) {
            throw new IllegalArgumentException("Dados de atualização são obrigatórios.");
        }
        var participantes = new java.util.HashSet<>(combinado.getUsuariosParticipantes());
        if (dados.participantesIds() != null) {
            participantes.clear();
            for (Long usuarioId : dados.participantesIds()) {
                if (usuarioId == null) throw new IllegalArgumentException("ID de participante é obrigatório.");
                participantes.add(usuarioRepository.findById(usuarioId)
                        .orElseThrow(() -> new IllegalArgumentException("Participante não encontrado: " + usuarioId)));
            }
        }
        participantes.removeIf(u -> u.getId().equals(combinado.getCriador().getId()));
        if (participantes.isEmpty() && combinado.getStatus() == StatusCombinado.AGUARDANDO_CONFIRMACAO) {
            throw new IllegalArgumentException("Informe ao menos um participante cadastrado diferente do criador.");
        }
        String nomes = participantes.isEmpty()
                ? combinado.getParticipanteNome()
                : participantes.stream().map(Usuario::getNome).sorted()
                        .collect(java.util.stream.Collectors.joining(", "));
        var titulo = dados.titulo() != null ? dados.titulo().trim() : combinado.getTitulo();
        var categoria = dados.categoria() != null ? dados.categoria() : combinado.getCategoria();
        var prazo = dados.dataPrazo() != null ? dados.dataPrazo() : combinado.getDataPrazo();
        validarCamposObrigatorios(titulo, categoria, combinado.getCriador().getNome(), nomes);
        validarPrazo(prazo);
        // Validações precedem a alteração do registro gerenciado.
        combinado.setTitulo(titulo);
        combinado.setCategoria(categoria);
        combinado.setDataPrazo(prazo);
        if (dados.descricao() != null) combinado.setDescricao(dados.descricao());
        if (dados.responsabilidades() != null) combinado.setResponsabilidades(dados.responsabilidades());
        combinado.setParticipantesUsuarios(participantes);
        combinado.setParticipanteNome(nomes);
        return CombinadoResumoDTO.de(repository.save(combinado));
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#id, authentication)")
    public CombinadoResumoDTO publicar(Long id, CombinadoDTO dados) {
        Combinado combinado = buscarPorId(id);
        if (combinado.getStatus() != StatusCombinado.RASCUNHO) {
            throw new IllegalArgumentException("Somente rascunhos podem ser publicados.");
        }
        combinado.getStatus().validarTransicao(StatusCombinado.AGUARDANDO_CONFIRMACAO);
        String titulo = dados == null ? combinado.getTitulo() : dados.titulo();
        var categoria = dados == null ? combinado.getCategoria() : dados.categoria();
        var prazo = dados == null ? combinado.getDataPrazo() : dados.dataPrazo();
        var participantes = new java.util.HashSet<>(combinado.getUsuariosParticipantes());
        if (dados != null && dados.participantesIds() != null) {
            participantes.clear();
            for (Long usuarioId : dados.participantesIds()) {
                if (usuarioId == null) throw new IllegalArgumentException("ID de participante é obrigatório.");
                participantes.add(usuarioRepository.findById(usuarioId)
                        .orElseThrow(() -> new IllegalArgumentException("Participante não encontrado: " + usuarioId)));
            }
        }
        validarNaoAutoconvite(participantes, combinado.getCriador());
        if (participantes.isEmpty()) {
            throw new IllegalArgumentException("Informe ao menos um participante cadastrado diferente do criador.");
        }
        String nomes = participantes.stream().map(Usuario::getNome).sorted()
                .collect(java.util.stream.Collectors.joining(", "));
        validarCamposObrigatorios(titulo, categoria, combinado.getCriador().getNome(), nomes);
        validarPrazo(prazo);
        String responsabilidades = dados == null ? combinado.getResponsabilidades() : dados.responsabilidades();
        responsabilidades = removerMarcadorRascunho(responsabilidades);
        // Todas as validações precedem a alteração do registro gerenciado.
        combinado.setTitulo(titulo.trim());
        combinado.setCategoria(categoria);
        combinado.setDataPrazo(prazo);
        if (dados != null) combinado.setDescricao(dados.descricao());
        combinado.setResponsabilidades(responsabilidades);
        combinado.setCriadorNome(combinado.getCriador().getNome());
        combinado.setParticipanteNome(nomes);
        combinado.setParticipantesUsuarios(participantes);
        combinado.setStatus(StatusCombinado.AGUARDANDO_CONFIRMACAO);
        Combinado salvo = repository.save(combinado);
        registrarAlteracaoStatus(salvo, StatusCombinado.RASCUNHO, salvo.getStatus(), null);
        dispararConvites(salvo, salvo.getCriador());
        return CombinadoResumoDTO.de(salvo);
    }

    private void validarNaoAutoconvite(java.util.Set<Usuario> participantes, Usuario criador) {
        if (criador != null && participantes.stream()
                .anyMatch(participante -> participante.getId().equals(criador.getId()))) {
            throw new IllegalArgumentException("O criador não pode ser selecionado como participante.");
        }
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#id, authentication)")
    public CombinadoResumoDTO atualizarRascunho(Long id, CombinadoDTO dados) {
        var combinado = repository.buscarParaConvite(id)
                .orElseThrow(() -> new IllegalArgumentException("Combinado não encontrado."));
        if (combinado.getStatus() != StatusCombinado.RASCUNHO) {
            throw new IllegalArgumentException("Somente rascunhos podem ser atualizados nesta rota.");
        }
        if (!dados.isTituloValido()) throw new IllegalArgumentException("O título do rascunho é obrigatório.");
        var participantes = new java.util.HashSet<>(combinado.getUsuariosParticipantes());
        if (dados.participantesIds() != null) {
            participantes.clear();
            for (Long usuarioId : dados.participantesIds()) {
                if (usuarioId == null) throw new IllegalArgumentException("ID de participante é obrigatório.");
                participantes.add(usuarioRepository.findById(usuarioId)
                        .orElseThrow(() -> new IllegalArgumentException("Participante não encontrado: " + usuarioId)));
            }
        }
        combinado.setTitulo(dados.titulo().trim());
        combinado.setDescricao(dados.descricao());
        combinado.setCategoria(dados.categoria());
        combinado.setDataPrazo(dados.dataPrazo());
        combinado.setResponsabilidades(dados.responsabilidades());
        combinado.setParticipantesUsuarios(participantes);
        combinado.setCriadorNome(combinado.getCriador().getNome());
        combinado.setParticipanteNome(participantes.stream().map(Usuario::getNome).sorted()
                .collect(java.util.stream.Collectors.joining(", ")));
        return CombinadoResumoDTO.de(repository.save(combinado));
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#id, authentication)")
    public void excluirRascunho(Long id) {
        var combinado = repository.buscarParaConvite(id)
                .orElseThrow(() -> new IllegalArgumentException("Combinado não encontrado."));
        if (combinado.getStatus() != StatusCombinado.RASCUNHO) {
            throw new IllegalArgumentException("Somente rascunhos podem ser excluídos.");
        }
        responsabilidadeRepository.deleteAll(responsabilidadeRepository.findByCombinadoIdOrderByIdAsc(id));
        historicoService.excluirDoRascunho(id);
        var convites = conviteRepository.findByCombinadoId(id);
        if (!convites.isEmpty()) {
            convites.forEach(convite -> conviteHistoricoRepository.deleteAll(
                    conviteHistoricoRepository.findByConviteIdOrderByOcorridoEmAscIdAsc(convite.getId())));
            conviteRepository.deleteAll(convites);
        }
        repository.delete(combinado);
    }

    private String removerMarcadorRascunho(String responsabilidades) {
        if (responsabilidades == null || !responsabilidades.stripLeading().startsWith("{")) return responsabilidades;
        try {
            var json = JSON.readTree(responsabilidades);
            if (json instanceof com.fasterxml.jackson.databind.node.ObjectNode objeto && objeto.has("rascunho")) {
                objeto.put("rascunho", false);
                return JSON.writeValueAsString(objeto);
            }
        } catch (Exception ignored) {
            // Texto legado livre não é convertido nem descartado.
        }
        return responsabilidades;
    }

    private void validarCamposObrigatorios(String titulo, Object categoria, String criador, String participante) {
        if (titulo == null || titulo.trim().isBlank()) {
            throw new IllegalArgumentException("O título do combinado é obrigatório.");
        }
        if (categoria == null) {
            throw new IllegalArgumentException("A categoria do combinado é obrigatória.");
        }
        if (criador == null || criador.trim().isBlank()) {
            throw new IllegalArgumentException("O nome do criador é obrigatório.");
        }
        if (participante == null || participante.trim().isBlank()) {
            throw new IllegalArgumentException("O nome do participante é obrigatório.");
        }
    }

    private void validarPrazo(LocalDate prazo) {
        if (prazo == null) {
            throw new IllegalArgumentException("O prazo do combinado é obrigatório.");
        }
        if (prazo.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("O prazo do combinado deve ser uma data presente ou futura.");
        }
    }
}
