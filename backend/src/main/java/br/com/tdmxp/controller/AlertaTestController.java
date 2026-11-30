package br.com.tdmxp.controller;

import br.com.tdmxp.enums.AlertCategory;
import br.com.tdmxp.enums.RiskLevel;
import br.com.tdmxp.model.Alert;
import br.com.tdmxp.repository.AlertRepository;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/alerts")
public class AlertaTestController {

    private final JavaMailSender mailSender;
    private final AlertRepository alertRepository;

    @Value("${MAIL_FROM:${spring.mail.username}}")
    private String fromEmail;

    public AlertaTestController(JavaMailSender mailSender, AlertRepository alertRepository) {
        this.mailSender = mailSender;
        this.alertRepository = alertRepository;
    }

    public record TesteAlertaRequest(
            String emailDestino,
            String nomeDestino,
            String cidade,
            String uf,
            AlertCategory categoria,
            RiskLevel nivelRisco,
            String titulo,
            String descricao,
            String fonteUrl,
            boolean salvarNoBanco
    ) {}

    @PostMapping("/test-send")
    public ResponseEntity<?> enviarAlertaTempoReal(@RequestBody TesteAlertaRequest req) {
        try {
            if (req.emailDestino() == null || req.emailDestino().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of(
                        "status", "ERROR",
                        "message", "E-mail de destino é obrigatório."
                ));
            }

            String cidade = (req.cidade() != null && !req.cidade().isBlank()) ? req.cidade().trim() : "Goiana";
            String uf = (req.uf() != null && !req.uf().isBlank()) ? req.uf().trim().toUpperCase() : "PE";
            AlertCategory categoria = req.categoria() != null ? req.categoria() : AlertCategory.TEMPESTADE;
            RiskLevel risco = req.nivelRisco() != null ? req.nivelRisco() : RiskLevel.ALTO;
            String titulo = (req.titulo() != null && !req.titulo().isBlank())
                    ? req.titulo().trim()
                    : "Aviso de Risco Meteorológico - TDMXP";
            String descricao = (req.descricao() != null && !req.descricao().isBlank())
                    ? req.descricao().trim()
                    : "Monitoramento em tempo real: atenção redobrada para condições severas na região.";
            String fonte = (req.fonteUrl() != null && !req.fonteUrl().isBlank())
                    ? req.fonteUrl().trim()
                    : "https://portal.inmet.gov.br";

            if (req.salvarNoBanco()) {
                Alert alert = new Alert();
                alert.setExternalId("teste-realtime-" + UUID.randomUUID());
                alert.setTitle(titulo);
                alert.setDescription(descricao);
                alert.setCategory(categoria);
                alert.setRiskLevel(risco);
                alert.setCity(cidade);
                alert.setLocationUf(uf);
                alert.setSourceName("TDMXP Teste Tempo Real");
                alert.setSourceUrl(fonte);
                alert.setPublishedAt(LocalDateTime.now());
                alertRepository.save(alert);
            }

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(fromEmail, "TDMXP Alertas");
            helper.setTo(req.emailDestino().trim());
            helper.setSubject("[TDMXP • " + risco + "] " + titulo + " (" + cidade + "/" + uf + ")");

            String nome = (req.nomeDestino() != null && !req.nomeDestino().isBlank()) ? req.nomeDestino().trim() : "Usuário";
            String html = """
                <div style="font-family: Arial, sans-serif; background:#05080f; color:#f8fafc; padding:24px; border-radius:12px;">
                  <p style="color:#38bdf8; font-weight:bold; letter-spacing:1px; margin:0 0 8px;">TDMXP • ALERTA EM TEMPO REAL</p>
                  <h2 style="margin:0 0 12px; color:#ffffff;">%s</h2>
                  <p style="color:#cbd5e1;">Olá, <strong>%s</strong>. Um novo aviso foi emitido para <strong>%s/%s</strong>:</p>
                  <div style="background:#0f172a; border-left:4px solid #ff9900; padding:14px; border-radius:8px; margin:16px 0;">
                    <p style="margin:0 0 6px;"><strong>Categoria:</strong> %s &nbsp;|&nbsp; <strong>Risco:</strong> <span style="color:#fbbf24;">%s</span></p>
                    <p style="margin:8px 0 0; color:#e2e8f0; line-height:1.5;">%s</p>
                  </div>
                  <p style="font-size:13px; color:#94a3b8;">Fonte oficial: <a href="%s" style="color:#38bdf8;">%s</a></p>
                  <hr style="border:0; border-top:1px solid #1e293b; margin:18px 0;">
                  <p style="font-size:12px; color:#64748b; margin:0;">TDMXP — Inteligência que conecta. Tecnologia que protege.</p>
                </div>
                """.formatted(titulo, nome, cidade, uf, categoria, risco, descricao, fonte, fonte);

            helper.setText(html, true);
            mailSender.send(message);

            return ResponseEntity.ok(Map.of(
                    "status", "SENT",
                    "destinatario", req.emailDestino().trim(),
                    "regiao", cidade + "/" + uf,
                    "titulo", titulo
            ));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of(
                    "status", "ERROR",
                    "message", e.getMessage() != null ? e.getMessage() : "Erro ao enviar e-mail"
            ));
        }
    }
}