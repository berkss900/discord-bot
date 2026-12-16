const fs = require('fs');
const {
  Events, EmbedBuilder, SlashCommandBuilder, MessageFlags, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, InteractionContextType, ChannelType
} = require('discord.js');

const SITE = 'https://www.sancakmc.com';
const COLOR = 0x2ecc71;
const EPH = MessageFlags.Ephemeral;
const DIR = process.env.DATA_DIR || '.';
const DB = DIR + '/istatistik.json';
const UPDATE_MS = 5 * 60 * 1000;

const MACE = '<:mace:1579523357802762483>';
const ELY = '<:ely:1579523278769230005>';
const MACE_BTN = { id: '1579523357802762483', name: 'mace' };
const ELY_BTN = { id: '1579523278769230005', name: 'ely' };

const FOUNDERS = ['nurullah17_', 'nailorer'];
const COMMAND_USERS = ['1578793161512460288'];
const COMMAND_ROLES = ['1566846225884651632', '1529204461560402090'];

const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const save = (d) => fs.writeFileSync(DB, JSON.stringify(d, null, 2));

function activeGiveaways(gid) {
  try {
    const db = JSON.parse(fs.readFileSync(DIR + '/cekilis.json', 'utf8'));
    return Object.values(db).filter(c => c.guild === gid && c.status === 'active' && c.end > Date.now()).length;
  } catch { return 0; }
}

async function payload(guild) {
  const members = await guild.members.fetch({ withPresences: true }).catch(() => guild.members.cache);
  const total = members.size || guild.memberCount;
  const bots = members.filter(m => m.user.bot).size;
  const online = members.filter(m => m.presence && m.presence.status !== 'offline').size;
  const offline = Math.max(total - online, 0);
  const gw = activeGiveaways(guild.id);

  const founders = FOUNDERS.map(name => {
    const m = members.find(x => x.user.username.toLowerCase() === name);
    return m ? `${m}` : `@${name}`;
  }).join(' • ');

  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`${MACE}  SANCAKMC | DİSCORD İSTATİSTİKLERİ`)
    .setDescription(`${ELY} Sunucumuzun anlık durumu aşağıda. Sayılar otomatik güncellenir.`)
    .addFields(
      { name: '👥 Toplam Üye', value: `**${total}**`, inline: true },
      { name: '🤖 Bot Sayısı', value: `**${bots}**`, inline: true },
      { name: '\u200b', value: '\u200b', inline: true },
      { name: '🟢 Çevrimiçi', value: `**${online}**`, inline: true },
      { name: '⚫ Çevrimdışı', value: `**${offline}**`, inline: true },
      { name: '🎉 Aktif Çekiliş', value: gw ? `✅ **Var** (${gw})` : '❌ **Yok**', inline: true },
      { name: '👑 Kurucular', value: founders },
    )
    .setFooter({ text: 'SANCAKMC | Rekabetin Yeni Adresi' })
    .setTimestamp();
  if (guild.iconURL()) embed.setThumbnail(guild.iconURL({ size: 256 }));

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('sb_ip').setLabel('Sunucu IP').setEmoji(MACE_BTN).setStyle(ButtonStyle.Success),
    new ButtonBuilder().setLabel('Web Sitemiz').setEmoji(ELY_BTN).setStyle(ButtonStyle.Link).setURL(SITE),
    new ButtonBuilder().setCustomId('ist_yenile').setLabel('Yenile').setEmoji('🔄').setStyle(ButtonStyle.Secondary),
  );
  return { embeds: [embed], components: [row] };
}

module.exports = (client) => {
  const lastRefresh = new Map();

  const command = new SlashCommandBuilder()
    .setName('dc').setDescription('Discord sunucu komutları')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand(s => s.setName('istatistik').setDescription('İstatistik mesajını kanala gönderir ve otomatik günceller')
      .addChannelOption(o => o.setName('kanal').setDescription('Gönderilecek kanal (boşsa bu kanal)').addChannelTypes(ChannelType.GuildText)));

  async function refreshAll() {
    const db = load();
    for (const [gid, r] of Object.entries(db)) {
      try {
        const guild = client.guilds.cache.get(gid);
        const ch = guild && await guild.channels.fetch(r.channel).catch(() => null);
        const msg = ch && await ch.messages.fetch(r.message).catch(() => null);
        if (!msg) { delete db[gid]; save(db); continue; }
        await msg.edit(await payload(guild));
      } catch (e) { console.error('[ISTATISTIK]', e.message); }
    }
  }

  client.once(Events.ClientReady, () => {
    setTimeout(async () => {
      try { await client.application.commands.create(command.toJSON()); console.log('[ISTATISTIK] /dc kaydedildi.'); }
      catch (e) { console.error('[ISTATISTIK] Komut kaydi:', e.message); }
    }, 35000);
    setInterval(refreshAll, UPDATE_MS);
  });

  client.on('interactionCreate', async (i) => {
    try {
      if (i.isButton() && i.customId === 'ist_yenile') {
        const last = lastRefresh.get(i.guild.id) || 0;
        if (Date.now() - last < 15000) return i.reply({ content: '⏳ Biraz bekle, az önce yenilendi.', flags: EPH });
        lastRefresh.set(i.guild.id, Date.now());
        return i.update(await payload(i.guild));
      }

      if (!i.isChatInputCommand() || i.commandName !== 'dc') return;
      const ok = COMMAND_USERS.includes(i.user.id) || i.user.id === i.guild.ownerId ||
        i.member.roles.cache.some(r => COMMAND_ROLES.includes(r.id));
      if (!ok) return i.reply({ content: '❌ Yetkin yok.', flags: EPH });

      await i.deferReply({ flags: EPH });
      const ch = i.options.getChannel('kanal') || i.channel;
      const msg = await ch.send(await payload(i.guild));
      const db = load();
      db[i.guild.id] = { channel: ch.id, message: msg.id };
      save(db);
      await i.editReply(`✅ İstatistik mesajı ${ch} kanalına gönderildi, 5 dakikada bir güncellenecek.`);
    } catch (e) {
      console.error('[ISTATISTIK]', e.message);
      if (i.isRepliable()) {
        const p = { content: '❌ Bir hata oluştu. Botun kanalda mesaj ve embed yetkisi olduğundan emin ol.', flags: EPH };
        (i.deferred || i.replied ? i.followUp(p) : i.reply(p)).catch(() => {});
      }
    }
  });

  return {};
};
