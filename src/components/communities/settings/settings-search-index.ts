/** Localized field labels and their focus targets on existing settings pages. */
export const settingsSearchIndex = {
  general: [
    ["redesign.adminSettings.general.communityName", "name"],
    ["communities.manage.description", "description"],
    ["redesign.adminSettings.general.joinPolicy", "joinPolicy"],
    ["redesign.adminSettings.general.feedPostPolicy", "feedPostPolicy"],
    ["communities.manage.newsSector", "news-sector"],
    ["redesign.adminSettings.general.listedInDirectory", "listed"],
    ["communities.manage.banner", "community-banner"],
    ["redesign.adminSettings.general.logo", "community-logo"],
  ],
  themes: [["communities.settings.themes.title", "theme-options"]],
  spaces: [
    ["redesign.adminSettings.spaces.surfaces", "spaces-order"],
    ["communities.rooms.name", "room-name"],
    ["communities.rooms.purpose", "room-purpose"],
    ["communities.rooms.visibility", "room-visibility"],
  ],
  members: [
    ["redesign.adminSettings.members.search", "member-search"],
    ["redesign.adminSettings.members.roleFilter", "member-role-filter"],
    ["redesign.adminSettings.members.email", "add-member-email"],
    ["redesign.adminSettings.members.role", "add-member-role"],
  ],
  matching: [
    [
      "communityMatching.startFromTemplate",
      "matching-template",
      "matching-name",
    ],
    ["communityMatching.typeName", "matching-name"],
    ["communityMatching.sharedQuestion", "matching-a"],
    ["communityMatching.offeringQuestion", "matching-a"],
    ["communityMatching.typeDescription", "matching-description"],
    ["communityMatching.matchingMode", "matching-mode"],
    ["communityMatching.seekingQuestion", "matching-b", "matching-mode"],
    ["communityMatching.topicOptions", "matching-topics"],
  ],
  invites: [
    [
      "communities.settings.invites.generalLink",
      "general-invite-link",
      "invite-heading",
    ],
    ["redesign.adminSettings.labels.invites", "invite-title", "invite-heading"],
    [
      "communities.settings.invites.maxUses",
      "invite-max-uses",
      "invite-form-toggle",
    ],
    [
      "communities.settings.invites.expiresIn",
      "invite-expires",
      "invite-form-toggle",
    ],
  ],
  rules: [
    ["communities.settings.rules.sectionTitle", "rule-title", "rule-add"],
    ["communities.settings.rules.sectionIcon", "rule-icon", "rule-add"],
    ["communities.settings.rules.sectionSlug", "rule-slug", "rule-add"],
    ["communities.settings.rules.sectionContent", "rule-content", "rule-add"],
  ],
  newsSources: [
    ["communities.settings.newsSources.website", "news-source-url"],
    [
      "communities.settings.newsSources.search",
      "news-source-search",
      "news-source-url",
    ],
  ],
  topics: [
    ["communities.settings.topics.emojiLabel", "topic-emoji"],
    ["communities.settings.topics.labelLabel", "topic-label"],
  ],
  links: [
    ["communities.settings.links.emoji", "link-emoji", "add-community-link"],
    [
      "communities.settings.links.labelPlaceholder",
      "link-label",
      "add-community-link",
    ],
    [
      "redesign.adminSettings.general.linkUrl",
      "link-address",
      "add-community-link",
    ],
  ],
  classroom: [
    ["communities.settings.classroom.policyTitle", "classroomCreatePolicy"],
    [
      "communities.settings.classroom.uploadPolicyTitle",
      "classroomUploadPolicy",
    ],
    ["communities.settings.classroom.storageTitle", "classroom-storage"],
  ],
  magazine: [
    ["magazineEditor.settings.nameLabel", "magazine-name"],
    ["magazineEditor.settings.slugLabel", "magazine-slug"],
    ["magazineEditor.settings.descriptionLabel", "magazine-description"],
    ["magazineEditor.settings.fontPairLabel", "magazine-font"],
    ["magazineEditor.settings.accentLabel", "magazine-accent"],
    ["magazineEditor.settings.topicsLabel", "magazine-topics"],
    ["magazineEditor.settings.visibilityLabel", "magazine-visibility"],
  ],
  broadcast: [
    ["broadcast.subject", "broadcast-subject"],
    ["broadcast.body", "broadcast-body"],
  ],
  autonomy: [["redesign.adminSettings.autonomy.enabled", "agent-permissions"]],
  acquire: [
    ["redesign.adminSettings.acquire.promotion", "community-recommendations"],
    ["redesign.adminSettings.acquire.referrals", "community-referrals"],
  ],
  integrations: [
    ["communities.settings.integrations.luma.title", "luma-calendar"],
    [
      "communities.settings.integrations.luma.apiKeyLabel",
      "luma-api-key",
      "luma-calendar",
    ],
  ],
  payments: [
    ["payments.country", "payment-country", "provider-heading"],
    ["payments.entityType", "payment-entity", "provider-heading"],
    ["payments.offerType", "offer-kind", "offers-heading"],
    ["payments.billingInterval", "offer-interval", "offers-heading"],
    ["payments.offerName", "offer-title", "offers-heading"],
    ["payments.description", "offer-description", "offers-heading"],
    ["payments.priceEUR", "offer-amount", "offers-heading"],
    ["payments.resource", "offer-resource", "offers-heading"],
    ["payments.paidEntry", "paid-entry", "offers-heading"],
    ["payments.filter", "sales-filter"],
  ],
  refunds: [],
  deleteMagazine: [],
  ownership: [
    [
      "redesign.adminSettings.ownership.recipient",
      "ownership-recipient",
      "ownership-title",
    ],
  ],
} as const;

/** Action names resolve to the action itself or the first step in its flow. */
export const settingsSearchActions = {
  members: [
    ["searchActions.ban", "member-search", "actionAliases.ban"],
    ["searchActions.remove", "member-search", "actionAliases.remove"],
    ["searchActions.addMember", "add-member-toggle"],
    ["searchActions.unban", "member-banned-tab", "actionAliases.unban"],
    [
      "searchActions.approveJoin",
      "member-pending-tab",
      "actionAliases.approveJoin",
    ],
    [
      "searchActions.rejectJoin",
      "member-pending-tab",
      "actionAliases.rejectJoin",
    ],
  ],
  spaces: [
    ["searchActions.archiveRoom", "archive-first-room:rooms-settings"],
    ["searchActions.restoreRoom", "restore-first-room:archived-rooms"],
    ["searchActions.createRoom", "room-name"],
  ],
  rules: [["searchActions.publishRules", "rule-publish:rule-add"]],
  links: [["searchActions.addLink", "add-community-link"]],
  ownership: [
    [
      "ownership.title",
      "ownership-recipient:ownership-title",
      "keywords.ownership",
    ],
  ],
} as const;
