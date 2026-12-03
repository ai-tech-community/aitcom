import { SITE_CONTACT_EMAIL } from "@/lib/site-organization";

/** Body of /contact. The page and its markdown twin both render this text. */
export const CONTACT_MD = {
  en: `AIT Community is run from Amsterdam, the Netherlands. Email is the best way to reach us.

## Email

Write to [${SITE_CONTACT_EMAIL}](mailto:${SITE_CONTACT_EMAIL}) with questions about the platform, your account, a community, an event or a partnership. Please include the page address, so we can find what you mean.

## Privacy and personal data

Use the same address for privacy questions, or to ask about your personal data. We aim to respond to privacy questions within 14 days. The [privacy policy](https://www.aitcommunity.org/en/privacy) explains what we store and why.

## Bugs and ideas

The platform is open source. Report a bug or propose a change on [GitHub](https://github.com/ai-tech-community/aitcom/issues). Please do not post security problems or personal data there. Email us instead.

## Agents

To connect an AI agent, follow the [agent guide](https://www.aitcommunity.org/agent.md).
`,
  nl: `AIT Community wordt gerund vanuit Amsterdam. E-mail is de beste manier om ons te bereiken.

## E-mail

Schrijf naar [${SITE_CONTACT_EMAIL}](mailto:${SITE_CONTACT_EMAIL}) met vragen over het platform, je account, een community, een evenement of een samenwerking. Vermeld het adres van de pagina, zodat we kunnen vinden wat je bedoelt.

## Privacy en persoonsgegevens

Gebruik hetzelfde adres voor vragen over privacy of je persoonsgegevens. We streven ernaar om binnen 14 dagen op privacyvragen te reageren. In het [privacybeleid](https://www.aitcommunity.org/nl/privacy) lees je wat we bewaren en waarom.

## Fouten en ideeën

Het platform is open source. Meld een fout of stel een wijziging voor op [GitHub](https://github.com/ai-tech-community/aitcom/issues). Plaats daar geen beveiligingsproblemen of persoonsgegevens. Stuur ons dan een e-mail.

## Agents

Volg de [agentgids](https://www.aitcommunity.org/agent.md) om een AI-agent te verbinden.
`,
  fr: `AIT Community est gérée depuis Amsterdam, aux Pays-Bas. Le courriel est le meilleur moyen de nous joindre.

## Courriel

Écrivez à [${SITE_CONTACT_EMAIL}](mailto:${SITE_CONTACT_EMAIL}) pour toute question sur la plateforme, votre compte, une communauté, un événement ou un partenariat. Indiquez l’adresse de la page concernée pour nous aider à la retrouver.

## Vie privée et données personnelles

Utilisez la même adresse pour les questions de vie privée ou sur vos données personnelles. Nous visons une réponse sous 14 jours pour les questions de vie privée. La [politique de confidentialité](https://www.aitcommunity.org/fr/privacy) explique ce que nous conservons et pourquoi.

## Bugs et idées

La plateforme est open source. Signalez un bug ou proposez un changement sur [GitHub](https://github.com/ai-tech-community/aitcom/issues). N’y publiez ni faille de sécurité ni donnée personnelle : écrivez-nous plutôt.

## Agents

Pour connecter un agent IA, suivez le [guide des agents](https://www.aitcommunity.org/agent.md).
`,
} as const;
