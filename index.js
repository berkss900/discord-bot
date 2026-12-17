require('fs').mkdirSync(process.env.DATA_DIR || '.', { recursive: true });
require('dotenv').config();
const fs = require('fs');

const {
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, ChannelType, PermissionFlagsBits, SlashCommandBuilder,
  AttachmentBuilder, REST, Routes, MessageFlags, InteractionContextType,
  ModalBuilder, TextInputBuilder, TextInputStyle
} = require('discord.js');

const {
  nukeCommand,
  handleNuke,
  handleNukeButton
} = require('./nuke');

const SERVER = 'SancakMC';
const COLOR = 0x2ecc71;
const DB = (process.env.DATA_DIR || '.') + '/data.json';

const REVIEW_ROLES = [
  '1566846225884651632',
  '1529204461560402090'
];

const MULAKAT_ROLE = '1566905730764640316';
const REJECT_COOLDOWN = 7 * 24 * 60 * 60 * 1000;

const load = () => {
  try {
    return JSON.parse(fs.readFileSync(DB, 'utf8'));
  } catch {
    return {};
  }
};

const save = d => fs.writeFileSync(DB, JSON.stringify(d, null, 2));

// TICKET KATEGORILERI

const CATS = {
  ban: { label: 'Ban İtiraz', emoji: '🔨', style: ButtonStyle.Danger },
  destek: { label: 'Genel Destek', emoji: '💬', style: ButtonStyle.Primary },
  bug: { label: 'Bug / Hata', emoji: '🐛', style: ButtonStyle.Secondary },
  sikayet: { label: 'Şikayet', emoji: '⚠️', style: ButtonStyle.Secondary },
  satin: { label: 'Satın Alma', emoji: '🛒', style: ButtonStyle.Success }
};

const MODALS = {
  destek: {
    title: 'Genel Destek Formu',
    fields: [
      {
        id: 'oyun',
        name: 'Oyun Adı',
        label: 'Minecraft kullanıcı adın nedir?',
        style: TextInputStyle.Short,
        max: 32,
        placeholder: 'Örn: Steve123'
      },
      {
        id: 'sebep',
        name: 'Açma Nedeni',
        label: 'Ticket açma nedenin nedir?',
        style: TextInputStyle.Paragraph,
        max: 1000,
        placeholder: 'Sorununu veya talebini yaz.'
      }
    ]
  }
};

// BASVURU SORULARI

const APPLICATIONS = {
  rehber: {
    title: 'Rehber Başvurusu',
    emoji: '🛡️',
    color: 0x3498db,
    questions: [
      { name: '1. Gerçek adın', label: 'Gerçek adın ne?', style: TextInputStyle.Short },
      { name: '2. Yaşın', label: 'Yaşın kaç?', style: TextInputStyle.Short },
      { name: '3. Minecraft kullanıcı adın', label: 'Minecraft kullanıcı adın ne?', style: TextInputStyle.Short },
      { name: '4. Aktiflik', label: 'Günde kaç saat aktifsin?', style: TextInputStyle.Short },
      { name: '5. Yetkili deneyimin', label: 'Daha önce başka sunucuda yetkili oldun mu?', style: TextInputStyle.Paragraph },
      { name: '6. TrapPvP bilgisi', label: 'TrapPvP modunu ne kadar biliyorsun?', style: TextInputStyle.Paragraph },
      { name: '7. Başvuru nedeni', label: 'Neden rehber olmak istiyorsun?', style: TextInputStyle.Paragraph },
      { name: '8. Susturma komutu', label: 'Süreli susturma komutu nedir?', style: TextInputStyle.Paragraph },
      { name: '9. Mute kaldırma', label: 'Yanlış mute nasıl kaldırılır?', style: TextInputStyle.Paragraph },
      { name: '10. Hile şüphesi', label: 'Hile şüphesi görürsen ne yaparsın?', style: TextInputStyle.Paragraph },
      { name: '11. Oyuncu kavgası', label: 'Kavga eden iki oyuncuya ne yaparsın?', style: TextInputStyle.Paragraph },
      { name: '12. Haksız mute iddiası', label: 'Haksız mute diyen oyuncuya ne yaparsın?', style: TextInputStyle.Paragraph },
      { name: '13. Yetkili hatası', label: 'Yetkili kural çiğnerse ne yaparsın?', style: TextInputStyle.Paragraph },
      { name: '14. Hakaret', label: 'Sen yokken sana hakaret edilirse ne yaparsın?', style: TextInputStyle.Paragraph }
    ]
  },

  aac: {
    title: 'AAC Kontrolcüsü Başvurusu',
    emoji: '🔍',
    color: 0xe67e22,
    questions: [
      { name: '1. Gerçek adın', label: 'Gerçek adın nedir?', style: TextInputStyle.Short },
      { name: '2. Yaşın', label: 'Kaç yaşındasın?', style: TextInputStyle.Short },
      { name: '3. Minecraft kullanıcı adın', label: 'Minecraft kullanıcı adın nedir?', style: TextInputStyle.Short },
      { name: '4. Aktiflik', label: 'Günde kaç saat aktifsin?', style: TextInputStyle.Short },
      { name: '5. AAC deneyimi', label: 'Daha önce AAC kontrolcüsü oldun mu?', style: TextInputStyle.Paragraph },
      { name: '6. AntiCheat bilgisi', label: 'AntiCheat sistemleri hakkında bilgin nedir?', style: TextInputStyle.Paragraph },
      { name: '7. Hile tespiti', label: 'Hile kullanıldığını anlamak için nelere dikkat edersin?', style: TextInputStyle.Paragraph },
      { name: '8. Sistem deneyimi', label: 'Hangi AntiCheat sistemlerini tanıyorsun?', style: TextInputStyle.Paragraph },
      { name: '9. Yanlış alarm', label: 'AAC şüpheli buldu ama hile göremedin. Ne yaparsın?', style: TextInputStyle.Paragraph },
      { name: '10. Hile ihbarı', label: 'Çok sayıda hile ihbarı gelirse ne yaparsın?', style: TextInputStyle.Paragraph },
      { name: '11. Arkadaşın', label: 'Arkadaşından şüphelenirsen ne yaparsın?', style: TextInputStyle.Paragraph },
      { name: '12. Yanlış suçlama', label: 'Yanlış suçlama yaptığını fark edersen ne yaparsın?', style: TextInputStyle.Paragraph }
    ]
  }
};

function getQuestionGroups(type) {
  const questions = APPLICATIONS[type].questions;
  const groups = [];

  for (let i = 0; i < questions.length; i += 5) {
    groups.push(questions.slice(i, i + 5));
  }

  return groups;
}

// CLIENT

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildPresences, GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// KOMUTLAR

const setupCmd = new SlashCommandBuilder()
  .setName('ticket-kur')
  .setDescription('Ticket panelini kurar')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setContexts(InteractionContextType.Guild)
  .addChannelOption(o => o.setName('panel').setDescription('Panel kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true))
  .addChannelOption(o => o.setName('log').setDescription('Transcript log kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true))
  .addRoleOption(o => o.setName('yetkili').setDescription('Ticket yetkili rolü').setRequired(true))
  .addChannelOption(o => o.setName('kategori').setDescription('Ticket kategorisi').addChannelTypes(ChannelType.GuildCategory));

const applicationSetupCmd = new SlashCommandBuilder()
  .setName('başvuru-kur')
  .setDescription('Başvuru panelini kurar')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setContexts(InteractionContextType.Guild)
  .addChannelOption(o => o.setName('panel').setDescription('Başvuru paneli kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true))
  .addChannelOption(o => o.setName('log').setDescription('Özel başvuru log kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true));

// BOT HAZIR

const mod = require('./moderasyon')(client);
const koruma = require('./koruma')(client);
require('./sesler')(client);
require('./istatistik')(client);
require('./cekilis')(client);
require('./sunucubilgi')(client);
require('./hosgeldin')(client);
require('./yapayzeka')(client);
const med = require('./medya')(client);
client.once('clientReady', async () => {
  console.log(`Bot açıldı: ${client.user.tag}`);

  try {
    const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

    await rest.put(
      Routes.applicationCommands(client.application.id),
      {
        body: [
          setupCmd.toJSON(),
          med.command.toJSON(),
          applicationSetupCmd.toJSON(),
          nukeCommand.toJSON(),
          ...koruma.commands.map(c => c.toJSON()),
          ...mod.commands.map(c => c.toJSON())
        ]
      }
    );

    console.log('Komutlar yüklendi.');
  } catch (e) {
    console.error('Komut yükleme hatası:', e);
  }
});

// YETKI KONTROL

function isStaff(member, cfg) {
  return member.roles.cache.has(cfg.role) ||
    member.permissions.has(PermissionFlagsBits.Administrator);
}

async function canReview(i) {
  const member = await i.guild.members.fetch(i.user.id);

  return REVIEW_ROLES.some(role =>
    member.roles.cache.has(role)
  );
}

function findOpen(guild, userId) {
  return guild.channels.cache.find(c =>
    c.type === ChannelType.GuildText &&
    c.topic &&
    c.topic.startsWith(`ticket:${userId}:`)
  );
}

// TICKET KURULUMU

async function setup(i) {
  if (!i.inGuild() ||
      !i.memberPermissions.has(PermissionFlagsBits.Administrator)) {
    return i.reply({
      content: '❌ Bu komutu sadece yöneticiler kullanabilir.',
      flags: MessageFlags.Ephemeral
    });
  }

  const panel = i.options.getChannel('panel');
  const log = i.options.getChannel('log');
  const role = i.options.getRole('yetkili');
  const cat = i.options.getChannel('kategori');

  const db = load();

  db[i.guild.id] = {
    ...(db[i.guild.id] || {}),
    panel: panel.id,
    log: log.id,
    role: role.id,
    category: cat ? cat.id : null
  };

  save(db);

  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`🎫 ${SERVER} Destek Merkezi`)
    .setDescription(
      `**${SERVER}** destek sistemine hoş geldin!\n\n` +
      `Aşağıdaki butonlardan konuna uygun olanı seçerek özel bir destek talebi açabilirsin.\n\n` +
      Object.values(CATS).map(c => `${c.emoji} **${c.label}**`).join('\n') +
      `\n\n> Gereksiz ticket açmak ve yetkilileri etiketlemek yasaktır.`
    )
    .setThumbnail(i.guild.iconURL())
    .setFooter({ text: `${SERVER} • Destek Sistemi` })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    Object.entries(CATS).map(([k, c]) =>
      new ButtonBuilder()
        .setCustomId(`tk_open:${k}`)
        .setLabel(c.label)
        .setEmoji(c.emoji)
        .setStyle(c.style)
    )
  );

  await panel.send({ embeds: [embed], components: [row] });

  await i.reply({
    content: `✅ Ticket paneli ${panel} kanalına gönderildi.`,
    flags: MessageFlags.Ephemeral
  });
}

// BASVURU PANELI

async function setupApplications(i) {
  if (!i.inGuild() ||
      !i.memberPermissions.has(PermissionFlagsBits.Administrator)) {
    return i.reply({
      content: '❌ Bu komutu sadece yöneticiler kullanabilir.',
      flags: MessageFlags.Ephemeral
    });
  }

  const panel = i.options.getChannel('panel');
  const log = i.options.getChannel('log');

  const db = load();

  db[i.guild.id] = {
    ...(db[i.guild.id] || {}),
    appPanel: panel.id,
    appLog: log.id,
    appDrafts: db[i.guild.id]?.appDrafts || {},
    applications: db[i.guild.id]?.applications || {}
  };

  save(db);

  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle('📋 SancakMC Yetkili Başvuru Merkezi')
    .setDescription(
      `**SancakMC** yetkili başvuru sistemine hoş geldin!\n\n` +
      `Sunucumuzda görev almak istiyorsan aşağıdaki başvuru türlerinden sana uygun olanı seçebilirsin.\n\n` +
      `🛡️ **Rehber Başvurusu**\n` +
      `Oyunculara yardımcı olmak ve sunucu düzenini korumak isteyenler için.\n\n` +
      `🔍 **AAC Kontrolcüsü Başvurusu**\n` +
      `AntiCheat kontrollerinde görev almak isteyenler için.\n\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `• Soruların tamamını cevaplaman zorunludur.\n` +
      `• Gerçek bilgiler vermen gerekmektedir.\n` +
      `• Başvurular yetkili ekip tarafından değerlendirilecektir.\n` +
      `• Reddedilen başvurular 7 gün sonra tekrar gönderilebilir.\n\n` +
      `> Başvuru göndermek, otomatik olarak yetkili olacağın anlamına gelmez.`
    )
    .setFooter({ text: 'SancakMC • Başvuru Sistemi' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('app_start:rehber')
      .setLabel('Rehber Başvurusu')
      .setEmoji('🛡️')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('app_start:aac')
      .setLabel('AAC Kontrolcüsü')
      .setEmoji('🔍')
      .setStyle(ButtonStyle.Success)
  );

  await panel.send({ embeds: [embed], components: [row] });

  await i.reply({
    content: `✅ Başvuru paneli ${panel} kanalına gönderildi.\n📁 Log kanalı: ${log}`,
    flags: MessageFlags.Ephemeral
  });
}

// BASVURU FORMU

async function showApplicationModal(i, type, stage) {
  const application = APPLICATIONS[type];
  if (!application) return;

  const groups = getQuestionGroups(type);
  const questions = groups[stage];

  const modal = new ModalBuilder()
    .setCustomId(`appform:${type}:${stage}`)
    .setTitle(`${application.title} (${stage + 1}/${groups.length})`);

  const questionOffset = groups
    .slice(0, stage)
    .reduce((sum, group) => sum + group.length, 0);

  modal.addComponents(
    questions.map((q, index) => {
      const number = questionOffset + index + 1;

      return new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(`answer_${number}`)
          .setLabel(q.label.slice(0, 45))
          .setPlaceholder(q.label.slice(0, 100))
          .setStyle(q.style)
          .setRequired(true)
          .setMinLength(2)
          .setMaxLength(1000)
      );
    })
  );

  await i.showModal(modal);
}

async function startApplication(i, type) {
  const db = load();
  const cfg = db[i.guild.id];

  if (!cfg || !cfg.appLog) {
    return i.reply({
      content: '❌ Başvuru sistemi henüz kurulmamış.',
      flags: MessageFlags.Ephemeral
    });
  }

  if (!APPLICATIONS[type]) return;

  const apps = Object.values(cfg.applications || {});

  const previous = apps
    .filter(a => a.userId === i.user.id && a.type === type)
    .sort((a, b) => b.createdAt - a.createdAt)[0];

  if (previous && previous.status === 'pending') {
    return i.reply({
      content: '❌ Zaten değerlendirme bekleyen bir başvurun var.',
      flags: MessageFlags.Ephemeral
    });
  }

  if (previous && previous.status === 'approved') {
    return i.reply({
      content: '❌ Bu başvurun daha önce onaylanmış.',
      flags: MessageFlags.Ephemeral
    });
  }

  if (previous &&
      previous.status === 'rejected' &&
      Date.now() - previous.rejectedAt < REJECT_COOLDOWN) {

    const remaining = Math.ceil(
      (REJECT_COOLDOWN - (Date.now() - previous.rejectedAt)) /
      (60 * 60 * 1000)
    );

    return i.reply({
      content: `❌ Yeniden başvurabilmek için yaklaşık **${remaining} saat** beklemelisin.`,
      flags: MessageFlags.Ephemeral
    });
  }

  const key = `${i.user.id}:${type}`;

  cfg.appDrafts = cfg.appDrafts || {};

  cfg.appDrafts[key] = {
    userId: i.user.id,
    type,
    answers: [],
    stage: 0,
    createdAt: Date.now()
  };

  save(db);

  await showApplicationModal(i, type, 0);
}

async function submitApplicationModal(i, type, stage) {
  const db = load();
  const cfg = db[i.guild.id];

  if (!cfg || !APPLICATIONS[type]) {
    return i.reply({
      content: '❌ Başvuru sistemi bulunamadı.',
      flags: MessageFlags.Ephemeral
    });
  }

  const key = `${i.user.id}:${type}`;
  const draft = cfg.appDrafts?.[key];

  if (!draft || draft.stage !== stage) {
    return i.reply({
      content: '❌ Başvuru oturumun bulunamadı. Yeniden başvurmayı dene.',
      flags: MessageFlags.Ephemeral
    });
  }

  const groups = getQuestionGroups(type);
  const questions = groups[stage];

  const offset = groups
    .slice(0, stage)
    .reduce((sum, group) => sum + group.length, 0);

  questions.forEach((q, index) => {
    const number = offset + index + 1;

    const answer = i.fields
      .getTextInputValue(`answer_${number}`)
      .trim();

    draft.answers.push({
      name: q.name,
      value: answer
    });
  });

  draft.stage++;

  if (draft.stage < groups.length) {
    save(db);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`app_next:${type}:${draft.stage}`)
        .setLabel(`Sonraki Sorular (${draft.stage + 1}/${groups.length})`)
        .setEmoji('➡️')
        .setStyle(ButtonStyle.Primary)
    );

    return i.reply({
      content: `✅ ${questions.length} sorunun cevapları kaydedildi. Devam etmek için butona bas.`,
      components: [row],
      flags: MessageFlags.Ephemeral
    });
  }

  await i.deferReply({ flags: MessageFlags.Ephemeral });

  const appId = `${Date.now()}-${i.user.id}`;
  const application = APPLICATIONS[type];

  const embed = new EmbedBuilder()
    .setColor(application.color)
    .setTitle(`${application.emoji} ${application.title}`)
    .setDescription(
      `Yeni bir başvuru gönderildi!\n\n` +
      `**Başvuru sahibi:** <@${i.user.id}>\n` +
      `**Başvuru türü:** ${application.title}\n` +
      `**Durum:** 🟡 Değerlendirme Bekliyor\n` +
      `**Başvuru ID:** ${appId}`
    )
    .setThumbnail(i.user.displayAvatarURL())
    .setFooter({ text: 'SancakMC • Başvuru Sistemi' })
    .setTimestamp();

  for (const answer of draft.answers) {
    embed.addFields({
      name: answer.name,
      value: answer.value.slice(0, 1024),
      inline: false
    });
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`app_review:approve:${appId}`)
      .setLabel('Onayla')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId(`app_review:reject:${appId}`)
      .setLabel('Reddet')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger)
  );

  const logChannel = await i.guild.channels
    .fetch(cfg.appLog)
    .catch(() => null);

  if (!logChannel || !logChannel.isTextBased()) {
    delete cfg.appDrafts[key];
    save(db);
    return i.editReply('❌ Başvuru log kanalı bulunamadı.');
  }

  const logMessage = await logChannel.send({
    content: `📋 Yeni başvuru: <@${i.user.id}>`,
    embeds: [embed],
    components: [row],
    allowedMentions: { users: [i.user.id], roles: [] }
  });

  cfg.applications = cfg.applications || {};

  cfg.applications[appId] = {
    id: appId,
    userId: i.user.id,
    type,
    answers: draft.answers,
    status: 'pending',
    messageId: logMessage.id,
    channelId: logChannel.id,
    createdAt: Date.now()
  };

  delete cfg.appDrafts[key];
  save(db);

  await i.editReply(
    '✅ Başvurun başarıyla gönderildi! Yetkililerimiz başvurunu inceleyecektir.'
  );
}

// BASVURU ONAY / RED

async function reviewApplication(i, action, appId) {
  const db = load();
  const cfg = db[i.guild.id];

  if (!cfg || !cfg.applications?.[appId]) {
    return i.reply({
      content: '❌ Başvuru bulunamadı.',
      flags: MessageFlags.Ephemeral
    });
  }

  if (!await canReview(i)) {
    return i.reply({
      content: '❌ Bu işlem için yetkin bulunmuyor.',
      flags: MessageFlags.Ephemeral
    });
  }

  const app = cfg.applications[appId];

  if (app.status !== 'pending') {
    return i.reply({
      content: '❌ Bu başvuru zaten değerlendirilmiş.',
      flags: MessageFlags.Ephemeral
    });
  }

  const user = await client.users.fetch(app.userId).catch(() => null);

  let statusText;
  let dmText;

  if (action === 'approve') {
    // HER IKI BASVURU TURUNDE DE MULAKAT ROLU VERILIR.
    const member = await i.guild.members
      .fetch(app.userId)
      .catch(() => null);

    if (!member) {
      return i.reply({
        content: '❌ Kullanıcı sunucuda bulunamadı. Rol verilemedi.',
        flags: MessageFlags.Ephemeral
      });
    }

    const role = await i.guild.roles
      .fetch(MULAKAT_ROLE)
      .catch(() => null);

    if (!role) {
      return i.reply({
        content: '❌ Mülakat rolü bulunamadı. Rol ID değerini kontrol et.',
        flags: MessageFlags.Ephemeral
      });
    }

    try {
      await member.roles.add(role, `${APPLICATIONS[app.type].title} başvurusu onaylandı.`);
    } catch (error) {
      console.error('Mülakat rolü verme hatası:', error);

      return i.reply({
        content: '❌ Mülakat rolü verilemedi. Botun Rolleri Yönet yetkisini ve rol sıralamasını kontrol et.',
        flags: MessageFlags.Ephemeral
      });
    }

    app.status = 'approved';
    app.reviewedAt = Date.now();
    app.reviewedBy = i.user.id;

    statusText = '✅ BAŞVURU ONAYLANDI';

    dmText =
      `🎉 **SancakMC Başvuru Sonucu**\n\n` +
      `**${APPLICATIONS[app.type].title}** başvurun onaylandı!\n\n` +
      `Mülakat rolün hesabına verildi. Mülakat süreci için yetkililerle iletişime geçebilirsin.`;

  } else if (action === 'reject') {
    app.status = 'rejected';
    app.rejectedAt = Date.now();
    app.reviewedAt = Date.now();
    app.reviewedBy = i.user.id;

    statusText = '❌ BAŞVURU REDDEDİLDİ';

    dmText =
      `📋 **SancakMC Başvuru Sonucu**\n\n` +
      `Maalesef **${APPLICATIONS[app.type].title}** başvurun reddedildi.\n\n` +
      `7 gün sonra yeniden başvurabilirsin.`;

  } else {
    return i.reply({
      content: '❌ Geçersiz işlem.',
      flags: MessageFlags.Ephemeral
    });
  }

  save(db);

  const oldEmbed = EmbedBuilder.from(i.message.embeds[0]);

  oldEmbed.addFields({
    name: 'Değerlendirme Sonucu',
    value:
      `${statusText}\n` +
      `**İşlem yapan:** ${i.user}\n` +
      `**Tarih:** <t:${Math.floor(Date.now() / 1000)}:F>`,
    inline: false
  });

  const disabledRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`app_review:approve:${appId}`)
      .setLabel('Onayla')
      .setStyle(ButtonStyle.Success)
      .setDisabled(true),

    new ButtonBuilder()
      .setCustomId(`app_review:reject:${appId}`)
      .setLabel('Reddet')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(true)
  );

  await i.update({
    embeds: [oldEmbed],
    components: [disabledRow]
  });

  let dmSent = false;

  if (user) {
    dmSent = await user.send(dmText)
      .then(() => true)
      .catch(() => false);
  }

  if (!dmSent) {
    await i.followUp({
      content: '⚠️ İşlem kaydedildi ancak kullanıcıya DM gönderilemedi.',
      flags: MessageFlags.Ephemeral
    });
  }
}

// TICKET BUTONLARI

async function onOpenButton(i, key) {
  const cfg = load()[i.guild.id];

  if (!cfg) {
    return i.reply({
      content: '❌ Sistem kurulmamış.',
      flags: MessageFlags.Ephemeral
    });
  }

  const existing = findOpen(i.guild, i.user.id);

  if (existing) {
    return i.reply({
      content: `❌ Zaten açık bir ticketin var: ${existing}`,
      flags: MessageFlags.Ephemeral
    });
  }

  const m = MODALS[key];

  if (!m) return openTicket(i, key, null);

  const modal = new ModalBuilder()
    .setCustomId(`tk_modal:${key}`)
    .setTitle(m.title);

  modal.addComponents(
    m.fields.map(f =>
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(f.id)
          .setLabel(f.label)
          .setStyle(f.style)
          .setRequired(true)
          .setMinLength(2)
          .setMaxLength(f.max)
          .setPlaceholder(f.placeholder)
      )
    )
  );

  await i.showModal(modal);
}

async function onModalSubmit(i, key) {
  const m = MODALS[key];
  if (!m) return;

  const answers = m.fields.map(f => ({
    name: f.name,
    value: i.fields.getTextInputValue(f.id).trim()
  }));

  await openTicket(i, key, answers);
}

async function openTicket(i, key, answers) {
  const db = load();
  const cfg = db[i.guild.id];

  if (!cfg) {
    return i.reply({
      content: '❌ Sistem kurulmamış.',
      flags: MessageFlags.Ephemeral
    });
  }

  await i.deferReply({ flags: MessageFlags.Ephemeral });

  const existing = findOpen(i.guild, i.user.id);

  if (existing) {
    return i.editReply(`❌ Zaten açık bir ticketin var: ${existing}`);
  }

  const cat = CATS[key];

  cfg.counter = (cfg.counter || 0) + 1;
  save(db);

  const num = String(cfg.counter).padStart(4, '0');

  const name = i.user.username
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '') || 'kullanici';

  const view = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.AttachFiles,
    PermissionFlagsBits.EmbedLinks
  ];

  const channel = await i.guild.channels.create({
    name: `ticket-${num}-${name}`,
    type: ChannelType.GuildText,
    parent: cfg.category || null,
    topic: `ticket:${i.user.id}:${key}`,
    permissionOverwrites: [
      { id: i.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: i.user.id, allow: view },
      { id: cfg.role, allow: [...view, PermissionFlagsBits.ManageMessages] },
      { id: client.user.id, allow: [...view, PermissionFlagsBits.ManageChannels] }
    ]
  });

  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`${cat.emoji} ${cat.label} • Ticket #${num}`)
    .setDescription(
      `Merhaba ${i.user}, **${SERVER}** destek ekibi en kısa sürede seninle ilgilenecek.\n\n` +
      (answers ? 'Formda yazdığın bilgiler aşağıda.\n' : 'Lütfen sorununu **detaylı** bir şekilde yaz.\n') +
      (key === 'ban' ? '> Minecraft kullanıcı adını, ban sebebini ve yetkili adını yazmayı unutma.\n' : '') +
      (key === 'bug' ? '> Hatanın nasıl oluştuğunu ve varsa ekran görüntüsünü ekle.\n' : '') +
      (key === 'sikayet' ? '> Şikayet ettiğin oyuncunun adını ve kanıtını ekle.\n' : '')
    )
    .addFields(
      { name: 'Açan', value: `${i.user}`, inline: true },
      { name: 'Kategori', value: cat.label, inline: true }
    )
    .setThumbnail(i.user.displayAvatarURL())
    .setFooter({ text: `${SERVER} • Destek Sistemi` })
    .setTimestamp();

  if (answers) {
    for (const a of answers) {
      embed.addFields({
        name: a.name,
        value: a.value.slice(0, 1024),
        inline: false
      });
    }
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('tk_claim')
      .setLabel('Üstlen')
      .setEmoji('🙋')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('tk_close')
      .setLabel('Kapat')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger)
  );

  await channel.send({
    content: `${i.user} <@&${cfg.role}>`,
    embeds: [embed],
    components: [row]
  });

  await i.editReply(`✅ Ticketin açıldı: ${channel}`);
}

// TICKET USTLEN

async function claim(i) {
  const cfg = load()[i.guild.id];

  if (!cfg || !isStaff(i.member, cfg)) {
    return i.reply({
      content: '❌ Bunu sadece yetkililer yapabilir.',
      flags: MessageFlags.Ephemeral
    });
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('tk_claim')
      .setLabel('Üstlenildi')
      .setEmoji('🙋')
      .setStyle(ButtonStyle.Success)
      .setDisabled(true),

    new ButtonBuilder()
      .setCustomId('tk_close')
      .setLabel('Kapat')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger)
  );

  await i.update({ components: [row] });

  await i.channel.send({
    embeds: [
      new EmbedBuilder()
        .setColor(COLOR)
        .setDescription(`🙋 Bu ticket ${i.user} tarafından üstlenildi.`)
    ]
  });
}

// TICKET KAPATMA

async function askClose(i) {
  const cfg = load()[i.guild.id];

  if (!cfg || !i.channel.topic ||
      !i.channel.topic.startsWith('ticket:')) return;

  const ownerId = i.channel.topic.split(':')[1];

  if (i.user.id !== ownerId && !isStaff(i.member, cfg)) {
    return i.reply({
      content: '❌ Yetkin yok.',
      flags: MessageFlags.Ephemeral
    });
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('tk_confirm')
      .setLabel('Evet, kapat')
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId('tk_cancel')
      .setLabel('Vazgeç')
      .setStyle(ButtonStyle.Secondary)
  );

  await i.reply({
    content: '⚠️ Ticketi kapatmak istediğine emin misin?',
    components: [row]
  });
}

// TRANSCRIPT

async function makeTranscript(channel) {
  let all = [];
  let last;

  while (true) {
    const msgs = await channel.messages.fetch({
      limit: 100,
      ...(last && { before: last })
    });

    if (!msgs.size) break;

    all.push(...msgs.values());
    last = msgs.last().id;

    if (msgs.size < 100) break;
  }

  all.reverse();

  return all.map(m => {
    const t = m.createdAt.toLocaleString('tr-TR', {
      timeZone: 'Europe/Istanbul'
    });

    const files = m.attachments.size
      ? ` [Ek: ${m.attachments.map(a => a.url).join(', ')}]`
      : '';

    let emb = '';

    if (m.embeds.length) {
      emb = ' ' + m.embeds.map(e =>
        `[Embed: ${e.title || ''}${
          e.fields.length
            ? ' | ' + e.fields.map(f => `${f.name}: ${f.value}`).join(' | ')
            : ''
        }]`
      ).join(' ');
    }

    return `[${t}] ${m.author.tag}: ${m.content}${files}${emb}`;
  }).join('\n') || 'Mesaj yok.';
}

async function closeTicket(i) {
  const cfg = load()[i.guild.id];
  const ch = i.channel;

  if (!cfg || !ch.topic ||
      !ch.topic.startsWith('ticket:')) return;

  const [, ownerId, key] = ch.topic.split(':');

  if (i.user.id !== ownerId && !isStaff(i.member, cfg)) {
    return i.reply({
      content: '❌ Yetkin yok.',
      flags: MessageFlags.Ephemeral
    });
  }

  await i.update({
    content: '🔒 Ticket kapatılıyor, transcript hazırlanıyor...',
    components: []
  });

  const text = await makeTranscript(ch);

  const file = () =>
    new AttachmentBuilder(
      Buffer.from(text, 'utf8'),
      { name: `${ch.name}.txt` }
    );

  const embed = new EmbedBuilder()
    .setColor(0xe74c3c)
    .setTitle(`📁 Ticket Kapandı • ${ch.name}`)
    .addFields(
      { name: 'Açan', value: `<@${ownerId}>`, inline: true },
      { name: 'Kapatan', value: `${i.user}`, inline: true },
      { name: 'Kategori', value: CATS[key] ? CATS[key].label : key, inline: true }
    )
    .setFooter({ text: `${SERVER} • Destek Sistemi` })
    .setTimestamp();

  const logCh = await i.guild.channels
    .fetch(cfg.log)
    .catch(() => null);

  if (logCh) {
    await logCh.send({
      embeds: [embed],
      files: [file()]
    });
  }

  const owner = await client.users
    .fetch(ownerId)
    .catch(() => null);

  if (owner) {
    await owner.send({
      embeds: [embed],
      files: [file()]
    }).catch(() => {});
  }

  setTimeout(() => ch.delete().catch(() => {}), 3000);
}

// BUTUN ETKILESIMLER

client.on('interactionCreate', async i => {
  try {
    if (i.isChatInputCommand()) {
      if (i.commandName === 'ticket-kur') {
        return await setup(i);
      }

      if (i.commandName === 'başvuru-kur') {
        return await setupApplications(i);
      }

      if (i.commandName === 'nuke') {
        return await handleNuke(i);
      }
    }

    if (!i.inGuild() && (i.isButton() || i.isModalSubmit())) return;

    // NUKE BUTONLARI
    if (i.isButton() &&
        ['nuke_confirm', 'nuke_cancel'].includes(i.customId)) {
      return await handleNukeButton(i);
    }

    // BASVURU BASLAT
    if (i.isButton() && i.customId.startsWith('app_start:')) {
      const type = i.customId.split(':')[1];
      return await startApplication(i, type);
    }

    // BASVURU SONRAKI ASAMA
    if (i.isButton() && i.customId.startsWith('app_next:')) {
      const [, type, stageText] = i.customId.split(':');
      const stage = Number(stageText);

      const draft = load()[i.guild.id]?.appDrafts?.[
        `${i.user.id}:${type}`
      ];

      if (!draft || draft.stage !== stage) {
        return i.reply({
          content: '❌ Başvuru oturumun bulunamadı. Yeniden başvur.',
          flags: MessageFlags.Ephemeral
        });
      }

      return await showApplicationModal(i, type, stage);
    }

    // BASVURU CEVAPLARI
    if (i.isModalSubmit() && i.customId.startsWith('appform:')) {
      const [, type, stage] = i.customId.split(':');
      return await submitApplicationModal(i, type, Number(stage));
    }

    // BASVURU ONAY / RED
    if (i.isButton() && i.customId.startsWith('app_review:')) {
      const [, action, appId] = i.customId.split(':');
      return await reviewApplication(i, action, appId);
    }

    // TICKET FORM
    if (i.isModalSubmit() && i.customId.startsWith('tk_modal:')) {
      return await onModalSubmit(i, i.customId.split(':')[1]);
    }

    // TICKET BUTONLARI
    if (i.isButton()) {
      if (i.customId.startsWith('tk_open:')) {
        return await onOpenButton(i, i.customId.split(':')[1]);
      }

      if (i.customId === 'tk_close') {
        return await askClose(i);
      }

      if (i.customId === 'tk_cancel') {
        return await i.update({
          content: '❌ Kapatma iptal edildi.',
          components: []
        });
      }

      if (i.customId === 'tk_confirm') {
        return await closeTicket(i);
      }

      if (i.customId === 'tk_claim') {
        return await claim(i);
      }
    }

  } catch (e) {
    console.error('Interaction hatası:', e);

    const p = {
      content: '❌ Bir hata oluştu. Konsolu kontrol edin.',
      flags: MessageFlags.Ephemeral
    };

    if (i.isRepliable()) {
      (i.deferred || i.replied
        ? i.followUp(p)
        : i.reply(p)
      ).catch(() => {});
    }
  }
});

// BOT GIRIS

client.login(process.env.TOKEN);

// KORUMA-KAYIT: /koruma komutunu kesin kaydeder
client.once('clientReady', () => setTimeout(async () => {
  try {
    const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
    await rest.post(Routes.applicationCommands(client.application.id), { body: koruma.commands[0].toJSON() });
    console.log('[KORUMA] /koruma kaydedildi (index).');
  } catch (e) {
    console.error('[KORUMA] Kayit hatasi:', e.rawError ? JSON.stringify(e.rawError).slice(0, 1500) : e);
  }
}, 12000));
