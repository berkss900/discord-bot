const fs = require('fs');
const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType,
  PermissionFlagsBits, SlashCommandBuilder, MessageFlags, InteractionContextType,
  ModalBuilder, TextInputBuilder, TextInputStyle
} = require('discord.js');

const SERVER = 'SancakMC';
const COLOR = 0x9b59b6;
const DB = (process.env.DATA_DIR || '.') + '/medya.json';
const REVIEW_ROLES = ['1566846225884651632', '1529204461560402090'];
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const EPH = MessageFlags.Ephemeral;
const S = TextInputStyle.Short, P = TextInputStyle.Paragraph;

const STEPS = [
  { title: 'Hesap Bilgileri', fields: [
    { label: 'İçerik üretici adın', style: S, min: 2, max: 60, ph: 'Kanal/yayıncı adın' },
    { label: 'İçerik ürettiğin hesapların linki', style: P, min: 5, max: 500, ph: 'YouTube, Twitch, TikTok vb. linkleri' },
    { label: 'Takipçi ve ortalama izleyici sayın', style: S, min: 2, max: 150, ph: 'Örn: 5.000 takipçi, ort. 300 izleyici' },
    { label: 'Ne sıklıkla paylaşım yapıyorsun?', style: S, min: 2, max: 150, ph: 'Örn: Haftada 3 video' },
  ]},
  { title: 'İş Birliği', fields: [
    { label: 'Bizimle nasıl içerik üretirdin?', style: P, min: 10, max: 600, ph: 'Nasıl içerikler üretmeyi planlıyorsun?' },
    { label: 'Günde kaç video atabilirsin?', style: S, min: 1, max: 100, ph: 'Örn: 1-2 video' },
    { label: 'Neden biz?', style: P, min: 10, max: 600, ph: 'Neden SancakMC ile çalışmak istiyorsun?' },
  ]},
];

const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const save = (d) => fs.writeFileSync(DB, JSON.stringify(d, null, 2));
const drafts = new Map();

module.exports = (client) => {
  const command = new SlashCommandBuilder()
    .setName('medya-kur')
    .setDescription('Medya başvuru panelini kurar (sadece yöneticiler)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setContexts(InteractionContextType.Guild)
    .addChannelOption(o => o.setName('panel').setDescription('Panelin atılacağı kanal').addChannelTypes(ChannelType.GuildText).setRequired(true))
    .addChannelOption(o => o.setName('log').setDescription('Başvuruların düşeceği kanal').addChannelTypes(ChannelType.GuildText).setRequired(true))
    .addRoleOption(o => o.setName('rol').setDescription('Onaylanınca verilecek rol (boşsa rol verilmez)'));

  async function setup(i) {
    if (!i.inGuild() || !i.memberPermissions.has(PermissionFlagsBits.Administrator))
      return i.reply({ content: '❌ Bu komutu sadece **Yönetici** yetkisi olanlar kullanabilir.', flags: EPH });
    const panel = i.options.getChannel('panel');
    const log = i.options.getChannel('log');
    const role = i.options.getRole('rol');

    const db = load();
    db.config = db.config || {};
    db.config[i.guild.id] = { panel: panel.id, log: log.id, role: role ? role.id : null };
    save(db);

    const embed = new EmbedBuilder()
      .setColor(COLOR)
      .setTitle(`🎬 ${SERVER} Medya Başvurusu`)
      .setDescription(
        `**${SERVER}** ile iş birliği yapmak ister misin?\n\n` +
        `İçerik üreticisiysen aşağıdaki butondan başvurabilirsin.\n\n` +
        `> Tüm sorular zorunludur.\n` +
        `> Reddedilen başvuru sahipleri **1 hafta** sonra tekrar başvurabilir.`
      )
      .setThumbnail(i.guild.iconURL())
      .setFooter({ text: `${SERVER} • Medya Başvurusu` })
      .setTimestamp();
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('md_start').setLabel('Medya Başvurusu').setEmoji('🎬').setStyle(ButtonStyle.Primary)
    );
    await panel.send({ embeds: [embed], components: [row] });
    await i.reply({ content: `✅ Panel ${panel} kanalına gönderildi. Başvurular ${log} kanalına düşecek.` + (role ? `\nOnaylananlara ${role} rolü verilecek.` : ''), flags: EPH });
  }

  function buildModal(step) {
    const s = STEPS[step];
    const m = new ModalBuilder().setCustomId(`md_modal:${step}`).setTitle(`Medya Başvurusu (${step + 1}/${STEPS.length})`);
    m.addComponents(s.fields.map((f, idx) => new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId(`q${idx}`).setLabel(f.label.slice(0, 45)).setStyle(f.style)
        .setRequired(true).setMinLength(f.min).setMaxLength(f.max).setPlaceholder(f.ph.slice(0, 100))
    )));
    return m;
  }

  async function start(i) {
    const db = load();
    if (!db.config || !db.config[i.guild.id])
      return i.reply({ content: '❌ Medya başvurusu kurulmamış. Yetkiliye haber ver.', flags: EPH });
    const key = `${i.guild.id}:${i.user.id}`;
    if (db.pending && db.pending[key])
      return i.reply({ content: '⏳ Zaten bekleyen bir başvurun var. Sonuçlanmasını bekle.', flags: EPH });
    const until = db.cooldowns && db.cooldowns[key];
    if (until && until > Date.now())
      return i.reply({ content: `❌ Başvurun reddedildi. <t:${Math.floor(until / 1000)}:R> tekrar başvurabilirsin.`, flags: EPH });
    await i.showModal(buildModal(0));
  }

  async function next(i, step) {
    const d = drafts.get(`${i.guild.id}:${i.user.id}`);
    if (!d || !d.answers[step - 1])
      return i.reply({ content: '❌ Başvuru süren doldu. Panelden baştan başla.', flags: EPH });
    await i.showModal(buildModal(step));
  }

  async function onModal(i, step) {
    const key = `${i.guild.id}:${i.user.id}`;
    if (step === 0) drafts.set(key, { answers: [] });
    const d = drafts.get(key);
    if (!d) return i.reply({ content: '❌ Başvuru süren doldu. Panelden baştan başla.', flags: EPH });
    d.answers[step] = STEPS[step].fields.map((f, idx) => i.fields.getTextInputValue(`q${idx}`).trim());

    if (step < STEPS.length - 1) {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`md_next:${step + 1}`).setLabel(`Devam Et (${step + 2}/${STEPS.length})`).setEmoji('➡️').setStyle(ButtonStyle.Primary)
      );
      return i.reply({ content: `✅ **${STEPS[step].title}** kaydedildi. Sıradaki bölüme geçmek için butona bas.`, components: [row], flags: EPH });
    }

    await i.deferReply({ flags: EPH });
    const db = load();
    const cfg = db.config && db.config[i.guild.id];
    const logCh = cfg ? await i.guild.channels.fetch(cfg.log).catch(() => null) : null;
    if (!logCh) return i.editReply('❌ Başvuru kanalı bulunamadı. Yetkiliye haber ver.');

    const fields = [
      { name: 'Başvuran', value: `${i.user} (\`${i.user.id}\`)`, inline: true },
      { name: 'Hesap Açılışı', value: `<t:${Math.floor(i.user.createdTimestamp / 1000)}:R>`, inline: true },
    ];
    let n = 0;
    STEPS.forEach((st, si) => st.fields.forEach((f, fi) => {
      n++;
      fields.push({ name: `${n}. ${f.label}`.slice(0, 256), value: (d.answers[si][fi] || '-').slice(0, 1024), inline: false });
    }));

    const embed = new EmbedBuilder()
      .setColor(COLOR)
      .setTitle(`🎬 Medya Başvurusu • ${i.user.username}`)
      .addFields(fields)
      .setThumbnail(i.user.displayAvatarURL())
      .setFooter({ text: `${SERVER} • Medya Başvurusu` })
      .setTimestamp();
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('md_ok').setLabel('Onayla').setEmoji('✅').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('md_no').setLabel('Reddet').setEmoji('❌').setStyle(ButtonStyle.Danger),
    );
    const msg = await logCh.send({
      content: `${REVIEW_ROLES.map(r => `<@&${r}>`).join(' ')} yeni bir medya başvurusu var!`,
      embeds: [embed], components: [row],
    });

    db.apps = db.apps || {};
    db.pending = db.pending || {};
    db.apps[msg.id] = { user: i.user.id, guild: i.guild.id, status: 'pending' };
    db.pending[key] = msg.id;
    save(db);
    drafts.delete(key);
    await i.editReply("✅ Başvurun alındı! Yetkililer inceledikten sonra sana DM ile haber verilecek. DM'lerinin açık olduğundan emin ol.");
  }

  async function review(i, approve) {
    if (!i.inGuild() || !i.member.roles.cache.some(r => REVIEW_ROLES.includes(r.id)))
      return i.reply({ content: '❌ Başvuruları sadece yetkili roller sonuçlandırabilir.', flags: EPH });
    const db = load();
    const rec = db.apps && db.apps[i.message.id];
    if (!rec) return i.reply({ content: '❌ Bu başvurunun kaydı bulunamadı.', flags: EPH });
    if (rec.status !== 'pending') return i.reply({ content: '❌ Bu başvuru zaten sonuçlandırılmış.', flags: EPH });

    await i.deferUpdate();
    const notes = [];
    const cfg = (db.config && db.config[rec.guild]) || {};
    const user = await client.users.fetch(rec.user).catch(() => null);
    const key = `${rec.guild}:${rec.user}`;

    if (approve) {
      if (cfg.role) {
        const member = await i.guild.members.fetch(rec.user).catch(() => null);
        if (!member) notes.push('⚠️ Kullanıcı sunucuda değil, rol verilemedi.');
        else await member.roles.add(cfg.role).catch((e) => {
          console.error(e);
          notes.push('⚠️ Rol verilemedi. Botun rolü, verilecek rolün üstünde olmalı.');
        });
      }
    } else {
      db.cooldowns = db.cooldowns || {};
      db.cooldowns[key] = Date.now() + COOLDOWN_MS;
    }

    const dm = new EmbedBuilder()
      .setColor(approve ? 0x2ecc71 : 0xe74c3c)
      .setTitle(approve ? `✅ ${SERVER} • Başvurun Onaylandı` : `❌ ${SERVER} • Başvurun Reddedildi`)
      .setDescription(approve
        ? '**Medya başvurun** onaylandı! Yetkililer seninle iletişime geçecek.'
        : '**Medya başvurun** maalesef reddedildi.\n\n**1 hafta** sonra tekrar başvurabilirsin.')
      .setFooter({ text: `${SERVER} • Medya Başvurusu` })
      .setTimestamp();
    if (!user || !(await user.send({ embeds: [dm] }).then(() => true).catch(() => false)))
      notes.push("⚠️ Kullanıcıya DM gönderilemedi (DM'leri kapalı olabilir).");

    rec.status = approve ? 'approved' : 'rejected';
    rec.by = i.user.id;
    rec.at = Date.now();
    if (db.pending && db.pending[key] === i.message.id) delete db.pending[key];
    save(db);

    const result = EmbedBuilder.from(i.message.embeds[0])
      .setColor(approve ? 0x2ecc71 : 0xe74c3c)
      .addFields({ name: 'Sonuç', value: `${approve ? '✅ Onaylandı' : '❌ Reddedildi'} • ${i.user}` + (notes.length ? `\n${notes.join('\n')}` : '') });
    await i.editReply({ content: '', embeds: [result], components: [] });
  }

  client.on('interactionCreate', async (i) => {
    try {
      if (i.isChatInputCommand() && i.commandName === 'medya-kur') return await setup(i);
      if (i.isModalSubmit() && i.customId.startsWith('md_modal:')) return await onModal(i, Number(i.customId.split(':')[1]));
      if (i.isButton()) {
        if (i.customId === 'md_start') return await start(i);
        if (i.customId.startsWith('md_next:')) return await next(i, Number(i.customId.split(':')[1]));
        if (i.customId === 'md_ok') return await review(i, true);
        if (i.customId === 'md_no') return await review(i, false);
      }
    } catch (e) {
      console.error(e);
      const p = { content: '❌ Bir hata oluştu.', flags: EPH };
      if (i.isRepliable()) (i.deferred || i.replied ? i.followUp(p) : i.reply(p)).catch(() => {});
    }
  });

  return { command };
};
