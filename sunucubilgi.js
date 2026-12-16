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

const withIcon = (embed, guild) => { if (guild.iconURL()) embed.setThumbnail(guild.iconURL({ size: 256 })); return embed; };

const buttons = () => new ActionRowBuilder().addComponents(
  new ButtonBuilder().setLabel('Web Sitemiz').setEmoji(ELY_BTN).setStyle(ButtonStyle.Link).setURL(SITE),
  new ButtonBuilder().setCustomId('sb_ip').setLabel('IP Kopyala').setEmoji(MACE_BTN).setStyle(ButtonStyle.Success),
);

function infoPayload(guild) {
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
  return { embeds: [embed], components: [buttons()] };
}

function rulesPayload(guild) {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`${MACE}  SANCAKMC | SUNUCU KURALLARI`)
    .setDescription(
      `❤️ ***SancakMC ailesine hoş geldin!***\n` +
      `Herkesin huzurlu ve eğlenceli bir ortamda vakit geçirebilmesi için aşağıdaki kurallara uyman gerekir.`
    )
    .addFields(
      { name: '🤝 SAYGI HER ŞEYDEN ÖNCE GELİR', value: '・Hakaret, küfür, tehdit ve zorbalık yasaktır.\n・Din, ırk veya millet üzerinden aşağılayıcı söylemlerde bulunmak yasaktır.' },
      { name: '⚔️ ADİL OYUN, GERÇEK EĞLENCE!', value: '・Hile, makro ve avantaj sağlayan yasaklı programlar yasaktır.\n・Oyun açıklarını kötüye kullanmak kesinlikle yasaktır.' },
      { name: '💬 SOHBET ORTAMINI KORU', value: '・Kışkırtıcı davranışlardan ve gereksiz tartışmalardan kaçının.\n・+18 ve müstehcen içerik paylaşımı yasaktır.' },
      { name: '🚫 SPAM VE REKLAM YASAKTIR', value: '・Tekrarlayan mesajlar ve gereksiz etiketler yasaktır.\n・İzinsiz reklam yapmak yasaktır.' },
      { name: '🎯 OYUN DÜZENİNİ BOZMAYIN', value: '・Diğer oyuncuları rahatsız edecek davranışlardan kaçının.\n・Sunucu düzenini bozacak kötüye kullanımlar yasaktır.' },
      { name: '🔒 KİŞİSEL BİLGİLERİN KORUNMASI', value: '・Oyuncuların kişisel bilgilerini izinsiz paylaşmak yasaktır.\n・Özel mesajları kötüye kullanmak ve gizliliği ihlal etmek yasaktır.' },
      { name: '👑 YETKİLİLERE SAYGI', value: '・Yetkililerin uyarılarını dikkate alın.\n・Yaşadığınız sorunlarda destek kanallarını kullanın.' },
      { name: '⚖️ KURAL İHLALİ VE CEZALAR', value: 'Kurallara uymayan oyunculara ihlalin ciddiyetine göre uyarı, susturma, geçici uzaklaştırma veya kalıcı yasaklama uygulanabilir.' },
      {
        name: '\u200b',
        value:
          `__❤️ SancakMC yalnızca bir oyun sunucusu değil, birlikte güzel anılar biriktirdiğimiz bir topluluktur.__\n\n` +
          `${ELY} **Sunucu IP:** \`${IP}\`\n` +
          `${ELY} **Web Sitesi:** \`www.sancakmc.com\`\n\n` +
          `||🛡️ Kurallara uy, rekabetin tadını çıkar!||`,
      },
    )
    .setFooter({ text: 'SANCAKMC | Rekabetin Yeni Adresi' });
  if (guild.iconURL()) embed.setThumbnail(guild.iconURL({ size: 256 }));
  return { embeds: [embed], components: [buttons()] };
}

function marketPayload(guild) {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`${MACE}  SANCAKMC | MARKET`)
    .setDescription(
      `${MACE} **Gücüne güç kat, avantajı yakala!**\n` +
      `SancakMC marketinde rütbeler, özel ürünler ve daha fazlası seni bekliyor.\n\n` +
      `🛒 **Neden SancakMC Market?**\n` +
      `・⚡ Hızlı ve kolay alışveriş\n` +
      `・🔒 Güvenli ödeme\n` +
      `・🎁 Kampanya ve indirimler\n` +
      `・🎫 Sorun olursa ticket ile destek\n\n` +
      `${ELY} **Güncel ürünler ve fiyatlar için siteye göz at:**\n` +
      `${ELY} \`www.sancakmc.com\`\n\n` +
      `||🔥 Rekabette bir adım öne geç!||`
    )
    .setFooter({ text: 'SANCAKMC | Rekabetin Yeni Adresi' });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setLabel('Markete Git').setEmoji('🛒').setStyle(ButtonStyle.Link).setURL(SITE),
    new ButtonBuilder().setCustomId('sb_ip').setLabel('IP Kopyala').setEmoji(MACE_BTN).setStyle(ButtonStyle.Success),
  );
  return { embeds: [withIcon(embed, guild)], components: [row] };
}

module.exports = (client) => {
  const chOpt = (o) => o.setName('kanal').setDescription('Gönderilecek kanal (boşsa bu kanal)').addChannelTypes(ChannelType.GuildText);
  const command = new SlashCommandBuilder()
    .setName('sunucu').setDescription('Sunucu bilgi ve kurallar mesajları')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand(s => s.setName('bilgi').setDescription('Sunucu bilgi mesajını kanala gönderir').addChannelOption(chOpt))
    .addSubcommand(s => s.setName('market').setDescription('Market reklam mesajını kanala gönderir').addChannelOption(chOpt))
    .addSubcommand(s => s.setName('kurallar').setDescription('Sunucu kuralları mesajını kanala gönderir').addChannelOption(chOpt));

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

      const sub = i.options.getSubcommand();
      const ch = i.options.getChannel('kanal') || i.channel;
      await ch.send(sub === 'kurallar' ? rulesPayload(i.guild) : sub === 'market' ? marketPayload(i.guild) : infoPayload(i.guild));
      await i.reply({ content: `✅ Mesaj ${ch} kanalına gönderildi.`, flags: EPH });
    } catch (e) {
      console.error('[SUNUCUBILGI]', e.message);
      if (i.isRepliable() && !i.replied && !i.deferred) i.reply({ content: '❌ Mesaj gönderilemedi. Botun o kanalda yazma yetkisi var mı kontrol et.', flags: EPH }).catch(() => {});
    }
  });

  return {};
};
