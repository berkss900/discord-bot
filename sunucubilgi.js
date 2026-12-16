const {
  Events, EmbedBuilder, SlashCommandBuilder, MessageFlags, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, InteractionContextType, ChannelType
} = require('discord.js');

const SITE = 'https://www.sancakmc.com';
const IP = 'oyna.sancakmc.com';
const COLOR = 0x2ecc71;
const EPH = MessageFlags.Ephemeral;

const MACE = '<:mace:1579523357802762483>';
const ELY = '<:ely:1579523278769230005>';
const MACE_BTN = { id: '1579523357802762483', name: 'mace' };
const ELY_BTN = { id: '1579523278769230005', name: 'ely' };

const COMMAND_USERS = ['1578793161512460288'];
const COMMAND_ROLES = ['1566846225884651632', '1529204461560402090'];

function payload(guild) {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`${MACE}  SANCAKMC | SUNUCU BİLGİLERİ`)
    .setDescription(
      `${MACE} **SancakMC dünyasına hoş geldin!**\n` +
      `Rekabetin, stratejinin ve eğlencenin buluştuğu gelişmiş bir **TrapPvP** deneyimi.\n\n` +
      `📌 **Bu kanalda neler var?**\n` +
      `・📢 Duyurular ve güncellemeler\n` +
      `・📜 Kurallar ve bilgilendirmeler\n` +
      `・⚔️ Gelişmiş TrapPvP sistemleri\n` +
      `・🎁 Turnuvalar, etkinlikler ve ödüller\n\n` +
      `🛡️ __Gücünü kanıtla, rakiplerini alt et, zirveye yüksel!__\n\n` +
      `${ELY} **Sunucu IP:** \`${IP}\`\n` +
      `${ELY} **Web Sitesi:** \`www.sancakmc.com\`\n\n` +
      `||🔥 SancakMC'de macera seni bekliyor!||`
    )
    .setFooter({ text: 'SANCAKMC | Rekabetin Yeni Adresi' });
  if (guild.iconURL()) embed.setThumbnail(guild.iconURL({ size: 256 }));

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setLabel('Web Sitemiz').setEmoji(ELY_BTN).setStyle(ButtonStyle.Link).setURL(SITE),
    new ButtonBuilder().setCustomId('sb_ip').setLabel('IP Kopyala').setEmoji(MACE_BTN).setStyle(ButtonStyle.Success),
  );
  return { embeds: [embed], components: [row] };
}

module.exports = (client) => {
  const command = new SlashCommandBuilder()
    .setName('sunucu').setDescription('Sunucu bilgi mesajı')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand(s => s.setName('bilgi').setDescription('Sunucu bilgi mesajını kanala gönderir')
      .addChannelOption(o => o.setName('kanal').setDescription('Gönderilecek kanal (boşsa bu kanal)').addChannelTypes(ChannelType.GuildText)));

  client.once(Events.ClientReady, () => setTimeout(async () => {
    try { await client.application.commands.create(command.toJSON()); console.log('[SUNUCUBILGI] /sunucu kaydedildi.'); }
    catch (e) { console.error('[SUNUCUBILGI] Komut kaydi:', e.message); }
  }, 25000));

  client.on('interactionCreate', async (i) => {
    try {
      if (i.isButton() && i.customId === 'sb_ip')
        return await i.reply({ content: `🎮 Sunucu IP (basılı tutup kopyala):\n\`\`\`${IP}\`\`\``, flags: EPH });

      if (!i.isChatInputCommand() || i.commandName !== 'sunucu') return;
      const ok = COMMAND_USERS.includes(i.user.id) || i.user.id === i.guild.ownerId ||
        i.member.roles.cache.some(r => COMMAND_ROLES.includes(r.id));
      if (!ok) return i.reply({ content: '❌ Yetkin yok.', flags: EPH });

      const ch = i.options.getChannel('kanal') || i.channel;
      await ch.send(payload(i.guild));
      await i.reply({ content: `✅ Sunucu bilgi mesajı ${ch} kanalına gönderildi.`, flags: EPH });
    } catch (e) {
      console.error('[SUNUCUBILGI]', e.message);
      if (i.isRepliable() && !i.replied && !i.deferred) i.reply({ content: '❌ Mesaj gönderilemedi. Botun o kanalda yazma yetkisi var mı kontrol et.', flags: EPH }).catch(() => {});
    }
  });

  return {};
};
