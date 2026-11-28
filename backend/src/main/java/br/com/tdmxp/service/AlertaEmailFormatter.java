package br.com.tdmxp.service;

import br.com.tdmxp.enums.AlertCategory;
import br.com.tdmxp.model.Alert;
import br.com.tdmxp.model.User;
import org.springframework.stereotype.Component;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Component
public class AlertaEmailFormatter {

    public record EmailAlertaConsolidado(String assunto, String corpoTexto, String corpoHtml) {}

    public EmailAlertaConsolidado montarEmailPorRegiao(
            User usuario,
            String cidade,
            String uf,
            List<Alert> alertasDaRegiao) {

        String resumoRiscos = formatarCategoriasLegiveis(alertasDaRegiao);
        String resumoCapitalizado = resumoRiscos.substring(0, 1).toUpperCase() + resumoRiscos.substring(1);

        String localFormatado = cidade + "/" + uf;
        String assunto = String.format("[TDMXP] %s em %s", resumoCapitalizado, localFormatado);

        String dataHora = ZonedDateTime.now(ZoneId.of("America/Sao_Paulo"))
                .format(DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm"));

        StringBuilder texto = new StringBuilder();
        texto.append("Olá, ").append(usuario.getName()).append(",\n\n");
        texto.append("Identificamos ").append(resumoRiscos)
                .append(" na sua região monitorada (").append(localFormatado).append(").\n\n");
        texto.append("Fontes oficiais verificadas:\n");

        StringBuilder itensHtml = new StringBuilder();
        Set<String> urlsUnicas = new LinkedHashSet<>();

        for (Alert alerta : alertasDaRegiao) {
            String url = alerta.getSourceUrl();
            if (url == null || url.isBlank() || !urlsUnicas.add(url)) {
                continue;
            }
            String tituloFonte = (alerta.getTitle() != null && !alerta.getTitle().isBlank())
                    ? alerta.getTitle()
                    : "Boletim Oficial";

            texto.append("- ").append(tituloFonte).append(": ").append(url).append("\n");

            itensHtml.append("""
                    <li style="margin-bottom:10px;line-height:1.5;">
                      <strong style="color:#0F172A;">%s</strong><br>
                      <a href="%s" target="_blank" style="color:#2563EB;word-break:break-all;">%s</a>
                    </li>
                    """.formatted(escaparHtml(tituloFonte), escaparHtml(url), escaparHtml(url)));
        }

        texto.append("\nAtualizado em ").append(dataHora)
                .append(" • TDMXP Monitoramento de Alertas\n")
                .append("Em caso de emergência, ligue 199 (Defesa Civil) ou 193 (Bombeiros).");

        String corpoHtml = """
                <!DOCTYPE html>
                <html lang="pt-BR">
                <head><meta charset="UTF-8"></head>
                <body style="margin:0;padding:0;background-color:#F1F5F9;font-family:Arial,Helvetica,sans-serif;color:#1E293B;">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%%;background-color:#FFFFFF;border-radius:10px;border:1px solid #E2E8F0;overflow:hidden;">
                          <tr>
                            <td style="background-color:#0F172A;padding:18px 24px;color:#FFFFFF;font-size:17px;font-weight:700;">
                              TDMXP • Alerta na sua Região
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:24px;font-size:15px;line-height:1.6;">
                              <p style="margin:0 0 12px 0;">Olá, <strong>%s</strong>,</p>
                              <div style="background-color:#FEF3C7;border-left:4px solid #D97706;padding:14px 16px;border-radius:4px;margin-bottom:20px;">
                                <p style="margin:0;font-size:16px;font-weight:700;color:#92400E;">
                                  %s em %s
                                </p>
                                <p style="margin:6px 0 0 0;font-size:14px;color:#78350F;">
                                  Foram emitidos avisos oficiais para a região cadastrada na sua assinatura.
                                </p>
                              </div>
                              <p style="margin:0 0 8px 0;font-weight:700;color:#0F172A;">
                                Fontes oficiais verificadas:
                              </p>
                              <ul style="margin:0;padding-left:20px;font-size:14px;color:#334155;">
                                %s
                              </ul>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:16px 24px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;line-height:1.5;">
                              Atualizado em %s • Sistema TDMXP<br>
                              Em caso de emergência, acione a Defesa Civil (<strong>199</strong>) ou o Corpo de Bombeiros (<strong>193</strong>).
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(
                escaparHtml(usuario.getName()),
                escaparHtml(resumoCapitalizado),
                escaparHtml(localFormatado),
                itensHtml.toString(),
                escaparHtml(dataHora)
        );

        return new EmailAlertaConsolidado(assunto, texto.toString(), corpoHtml);
    }

    private String formatarCategoriasLegiveis(List<Alert> alertas) {
        Set<String> descricoes = new LinkedHashSet<>();

        for (Alert alerta : alertas) {
            AlertCategory categoria = alerta.getCategory();
            if (categoria == null) {
                continue;
            }
            switch (categoria) {
                case DESLIZAMENTO -> descricoes.add("risco de deslizamento");
                case TEMPESTADE -> descricoes.add("tempestade e chuva intensa");
                case INUNDACAO -> descricoes.add("inundação e alagamento");
                case QUEDA_DE_ENERGIA -> descricoes.add("queda de energia");
                case AGUA -> descricoes.add("risco hídrico");
                case OUTRO -> {
                    // Ignora categorias genéricas se houver outras específicas
                }
            }
        }

        if (descricoes.isEmpty()) {
            return "alerta meteorológico";
        }

        List<String> lista = List.copyOf(descricoes);
        if (lista.size() == 1) {
            return lista.get(0);
        }
        if (lista.size() == 2) {
            return lista.get(0) + " e " + lista.get(1);
        }
        return String.join(", ", lista.subList(0, lista.size() - 1)) + " e " + lista.get(lista.size() - 1);
    }

    private String escaparHtml(String texto) {
        if (texto == null) return "";
        return texto
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}