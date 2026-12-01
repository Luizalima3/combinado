package br.edu.ifpb.combinado.service;

import br.edu.ifpb.combinado.dto.ConviteRequestDTO;
import br.edu.ifpb.combinado.model.*;
import br.edu.ifpb.combinado.repository.CombinadoRepository;
import br.edu.ifpb.combinado.repository.ConviteRepository;
import br.edu.ifpb.combinado.repository.NotificacaoRepository;
import br.edu.ifpb.combinado.repository.UsuarioRepository;
import br.edu.ifpb.combinado.repository.ConviteHistoricoRepository;
import br.edu.ifpb.combinado.dto.ConviteRespostaDTO;
import br.edu.ifpb.combinado.model.enums.*;
import br.edu.ifpb.combinado.security.UsuarioPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ConviteService {

    private final ConviteRepository conviteRepository;
    private final CombinadoRepository combinadoRepository;
    private final UsuarioRepository usuarioRepository;
    private final NotificacaoRepository notificacaoRepository;
    private final ConviteHistoricoRepository historico;
    private final CombinadoService combinadoService;

    public ConviteService(ConviteRepository conviteRepository,
                          CombinadoRepository combinadoRepository,
                          UsuarioRepository usuarioRepository,
                          NotificacaoRepository notificacaoRepository,
                          ConviteHistoricoRepository historico,
                          CombinadoService combinadoService) {
        this.conviteRepository = conviteRepository;
        this.combinadoRepository = combinadoRepository;
        this.usuarioRepository = usuarioRepository;
        this.notificacaoRepository = notificacaoRepository;
        this.historico = historico;
        this.combinadoService = combinadoService;
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#combinadoId, authentication)")
    public Convite enviarConvite(Long combinadoId, ConviteRequestDTO dto) {
        Combinado combinado = combinadoRepository.buscarParaConvite(combinadoId)
                .orElseThrow(() -> new IllegalArgumentException("Combinado não encontrado: " + combinadoId));

        Usuario remetente = usuarioRepository.findById(dto.remetenteId())
                .orElseThrow(() -> new IllegalArgumentException("Remetente não encontrado: " + dto.remetenteId()));

        Usuario destinatario = usuarioRepository.findById(dto.destinatarioId())
                .orElseThrow(() -> new IllegalArgumentException("Destinatário não encontrado: " + dto.destinatarioId()));

        validarDestinatario(combinado, remetente, destinatario);
        combinado.adicionarParticipante(destinatario);

        Convite convite = new Convite();
        convite.setCombinado(combinado);
        convite.setRemetente(remetente);
        convite.setDestinatario(destinatario);
        convite.setMensagem(dto.mensagem());

        Convite salvo = conviteRepository.save(convite);
        historico.save(new ConviteHistorico(salvo, remetente, AcaoConvite.ENVIO, Instant.now()));

        // Gera notificação automática para o participante convidado
        String conteudo = String.format("Você foi convidado por %s para o combinado '%s'.", remetente.getNome(), combinado.getTitulo());
        Notificacao notificacao = new Notificacao(destinatario, "Novo Convite de Combinado", conteudo);
        notificacaoRepository.save(notificacao);

        return salvo;
    }

    @Transactional
    @PreAuthorize("isAuthenticated()")
    public ConviteRespostaDTO aceitar(Long id) { return responder(id, StatusConvite.ACEITO, null); }

    @Transactional
    @PreAuthorize("@combinadoAcesso.podeAcessar(#combinadoId, authentication)")
    public Combinado aceitarPorCombinado(Long combinadoId) {
        var combinado = combinadoRepository.buscarParaConvite(combinadoId)
                .orElseThrow(() -> new IllegalArgumentException("Combinado não encontrado."));
        validarEstado(combinado);
        var principal = (UsuarioPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        var convite = conviteRepository.findFirstByCombinadoIdAndDestinatarioIdOrderByDataEnvioDescIdDesc(
                combinadoId, principal.usuario().getId())
                .orElseThrow(() -> new AccessDeniedException("Somente o destinatário pode responder ao convite."));
        aceitar(convite.getId());
        return combinadoRepository.findById(combinadoId).orElseThrow();
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.podeAcessar(#combinadoId, authentication)")
    public Combinado recusarPorCombinado(
            Long combinadoId, br.edu.ifpb.combinado.dto.RecusaConviteDTO dados) {
        var principal = principal();
        var convite = conviteRepository
                .findFirstByCombinadoIdAndDestinatarioIdOrderByDataEnvioDescIdDesc(
                        combinadoId, principal.usuario().getId())
                .orElseThrow(() -> new AccessDeniedException("Somente o destinatário pode responder ao convite."));
        recusar(convite.getId(), dados);
        return combinadoRepository.findById(combinadoId).orElseThrow();
    }

    @Transactional
    @PreAuthorize("isAuthenticated()")
    public ConviteRespostaDTO recusar(Long id) { return responder(id, StatusConvite.RECUSADO, null); }

    @Transactional
    @PreAuthorize("isAuthenticated()")
    public ConviteRespostaDTO recusar(Long id, br.edu.ifpb.combinado.dto.RecusaConviteDTO dados) {
        String motivo = dados == null ? null : dados.motivo();
        if (motivo != null && motivo.length() > 500) throw new IllegalArgumentException("O motivo deve ter até 500 caracteres.");
        return responder(id, StatusConvite.RECUSADO, motivo);
    }


    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#combinadoId, authentication)")
    public java.util.List<br.edu.ifpb.combinado.dto.ConviteResumoDTO> enviarLote(
            Long combinadoId, br.edu.ifpb.combinado.dto.ConviteLoteDTO dados) {
        var ids = dados.participantesIds();
        if (ids == null || ids.isEmpty() || ids.size() > 100 || ids.stream().anyMatch(java.util.Objects::isNull)
                || new java.util.HashSet<>(ids).size() != ids.size()) {
            throw new IllegalArgumentException("Informe de 1 a 100 IDs distintos de participantes válidos.");
        }
        if (dados.mensagem() != null && dados.mensagem().length() > 255) {
            throw new IllegalArgumentException("A mensagem deve ter até 255 caracteres.");
        }
        var combinado = combinadoRepository.buscarParaConvite(combinadoId).orElseThrow();
        var principal = (UsuarioPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        Usuario remetente = usuarioRepository.findById(principal.usuario().getId()).orElseThrow();
        java.util.List<Convite> novos = new java.util.ArrayList<>();
        for (Long id : ids) {
            Usuario destinatario = usuarioRepository.findById(id)
                    .orElseThrow(() -> new IllegalArgumentException("Participante não encontrado: " + id));
            validarDestinatario(combinado, remetente, destinatario);
            var convite = new Convite();
            convite.setCombinado(combinado);
            convite.setRemetente(remetente);
            convite.setDestinatario(destinatario);
            convite.setMensagem(dados.mensagem());
            novos.add(convite);
        }
        novos.forEach(v -> combinado.adicionarParticipante(v.getDestinatario()));
        var salvos = conviteRepository.saveAll(novos);
        Instant agora = Instant.now();
        historico.saveAll(salvos.stream().map(v -> new ConviteHistorico(v, remetente, AcaoConvite.ENVIO, agora)).toList());
        notificacaoRepository.saveAll(salvos.stream().map(v -> new Notificacao(v.getDestinatario(),
                "Novo Convite de Combinado", String.format("Você foi convidado por %s para o combinado '%s'.",
                remetente.getNome(), combinado.getTitulo()))).toList());
        return salvos.stream().map(br.edu.ifpb.combinado.dto.ConviteResumoDTO::de).toList();
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#combinadoId, authentication)")
    public br.edu.ifpb.combinado.dto.ConviteResumoDTO reenviar(Long combinadoId, Long conviteId) {
        Convite convite = conviteDoCombinado(combinadoId, conviteId);
        if (convite.getStatus() != StatusConvite.PENDENTE) {
            throw new ConviteConflitoException("Somente convites pendentes podem ser reenviados.");
        }
        Usuario remetente = principal().usuario();
        convite.setDataEnvio(java.time.LocalDateTime.now());
        Convite salvo = conviteRepository.save(convite);
        notificacaoRepository.save(new Notificacao(
                salvo.getDestinatario(),
                "Convite reenviado",
                String.format("%s reenviou o convite para o combinado '%s'.",
                        remetente.getNome(), salvo.getCombinado().getTitulo())));
        return br.edu.ifpb.combinado.dto.ConviteResumoDTO.de(salvo);
    }

    @Transactional
    @PreAuthorize("@combinadoAcesso.eCriador(#combinadoId, authentication)")
    public void cancelarPendente(Long combinadoId, Long conviteId) {
        Convite convite = conviteDoCombinado(combinadoId, conviteId);
        if (convite.getStatus() != StatusConvite.PENDENTE) {
            throw new ConviteConflitoException("Somente convites pendentes podem ser cancelados.");
        }
        convite.setStatus(StatusConvite.EXPIRADO);
        conviteRepository.save(convite);
    }

    private Convite conviteDoCombinado(Long combinadoId, Long conviteId) {
        Convite convite = conviteRepository.findById(conviteId)
                .orElseThrow(() -> new IllegalArgumentException("Convite não encontrado."));
        if (convite.getCombinado() == null || !combinadoId.equals(convite.getCombinado().getId())) {
            throw new IllegalArgumentException("Convite não pertence a este combinado.");
        }
        return convite;
    }

    private void validarDestinatario(Combinado combinado, Usuario remetente, Usuario destinatario) {
        if (remetente.getId().equals(destinatario.getId())) {
            throw new IllegalArgumentException("O criador não pode enviar convite para si mesmo.");
        }
        if (combinado.getCriador() == null || !remetente.getId().equals(combinado.getCriador().getId())) {
            throw new AccessDeniedException("Somente o criador pode enviar convites.");
        }
        validarEstado(combinado);
        if (conviteRepository.existsByCombinadoIdAndDestinatarioIdAndStatus(combinado.getId(),
                destinatario.getId(), StatusConvite.PENDENTE)) {
            throw new ConviteConflitoException("Já existe um convite pendente para este participante.");
        }
        if (conviteRepository.findFirstByCombinadoIdAndDestinatarioIdOrderByDataEnvioDescIdDesc(
                combinado.getId(), destinatario.getId()).filter(v -> v.getStatus() == StatusConvite.ACEITO).isPresent()) {
            throw new ConviteConflitoException("O participante já aceitou o convite.");
        }
    }

    private UsuarioPrincipal principal() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UsuarioPrincipal principal)) {
            throw new AccessDeniedException("Autenticação necessária.");
        }
        return principal;
    }

    private ConviteRespostaDTO responder(Long id, StatusConvite resposta, String motivo) {
        var principal = principal();
        var identificacao = conviteRepository.identificar(id)
                .orElseThrow(() -> new AccessDeniedException("Convite indisponível."));
        if (!identificacao.destinatarioId().equals(principal.usuario().getId())) {
            throw new AccessDeniedException("Somente o destinatário pode responder ao convite.");
        }
        // Ordem uniforme com o envio: combinado primeiro, convite depois.
        Combinado combinado = combinadoRepository.buscarParaConvite(identificacao.combinadoId()).orElseThrow();
        Convite convite = conviteRepository.buscarParaResponder(id)
                .orElseThrow(() -> new AccessDeniedException("Convite indisponível."));
        if (!convite.getDestinatario().getId().equals(principal.usuario().getId())) {
            throw new AccessDeniedException("Somente o destinatário pode responder ao convite.");
        }
        validarEstado(combinado);
        if (convite.getStatus() != StatusConvite.PENDENTE) {
            throw new ConviteConflitoException("Este convite já foi respondido.");
        }
        var recente = conviteRepository.findFirstByCombinadoIdAndDestinatarioIdOrderByDataEnvioDescIdDesc(
                convite.getCombinado().getId(), convite.getDestinatario().getId()).orElseThrow();
        if (!recente.getId().equals(convite.getId())) {
            throw new ConviteConflitoException("Este convite foi substituído por um convite mais recente.");
        }
        AcaoConvite acao = switch (resposta) {
            case ACEITO -> AcaoConvite.ACEITE;
            case RECUSADO -> AcaoConvite.RECUSA;
            case PENDENTE -> throw new IllegalArgumentException("A resposta do convite deve ser ACEITO ou RECUSADO.");
            case EXPIRADO -> throw new IllegalArgumentException("Convite expirado não pode ser respondido.");
        };
        Instant agora = Instant.now();
        convite.setStatus(resposta);
        convite.setDataResposta(agora);
        convite.setMotivoRecusa(resposta == StatusConvite.RECUSADO ? motivo : null);
        conviteRepository.save(convite);
        historico.save(new ConviteHistorico(convite, convite.getDestinatario(),
                acao, agora, convite.getMotivoRecusa()));
        if (resposta == StatusConvite.ACEITO) {
            combinadoService.ativarSeTodosAceitaram(combinado);
        } else {
            Usuario criador = combinado.getCriador() == null ? convite.getRemetente() : combinado.getCriador();
            String texto = convite.getDestinatario().getNome() + " recusou o convite para o combinado '" + combinado.getTitulo() + "'.";
            if (motivo != null) texto += " Motivo: " + motivo;
            notificacaoRepository.save(new Notificacao(criador, "Convite recusado", texto));
        }
        return new ConviteRespostaDTO(convite.getId(), combinado.getId(), resposta, agora,
                convite.getMotivoRecusa(), combinado.getStatus());
    }


    private void validarEstado(Combinado combinado) {
        if (combinado.getStatus() != StatusCombinado.AGUARDANDO_CONFIRMACAO
                && combinado.getStatus() != StatusCombinado.ATIVO) {
            throw new ConviteConflitoException("O combinado não permite envio ou resposta de convites neste estado.");
        }
    }
}
