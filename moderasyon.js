const fs = require('fs');
const {
  SlashCommandBuilder, EmbedBuilder, ChannelType, MessageFlags, InteractionContextType
} = require('discord.js');

const ALLOWED_ROLES = ['1566846225884651632', '1529204461560402090'];
const EPH = MessageFlags.Ephemeral;

const canUse = (i) => i.inGuild() && i.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id));

// Kanal ID'si değişince kayıtlı dosyalardaki eski ID'yi yenisiyle değiştirir
function swapId(oldId, newId) {
  for (const file of ['./data.json', './basvuru.json']) {
    try {
      const text = fs.readFileSync(file, 'utf8');
      if (text.includes(oldId)) fs.writeFileSync(file, text.split(oldId).join(newId));
    } catch {}
  }
}

module.exports = (client) => {

  const sil = new SlashCommandBuilder()
    .setName('sil')
    .setDescription('Kanaldan belirtilen sayıda mesaj siler')
    .setContexts(InteractionContextType.Guild)
    .addIntegerOption(o => o.setName('miktar').setDescription('Kaç mesaj silinsin? (1-100)').setMinValue(1).setMaxValue(100).setRequired(true));

  const nuke = new SlashCommandBuilder()
    .setName('nuke')
    .setDescription('Kanaldaki bütün mesajları siler')
    .setContexts(InteractionContextType.Guild);

  async function onSil(i) {
    if (!canUse(i))
      return i.reply({ content: '❌ Bu komutu kullanma yetkin yok.', flags: EPH });

    const amount = i.options.getInteger('miktar');
    await i.deferReply({ flags: EPH });

    const deleted = await i.channel.bulkDelete(amount, true);
    let msg = `🧹 **${deleted.size}** mesaj silindi.`;
    if (deleted.size < amount) msg += `\n> Discord 14 günden eski mesajları toplu silemez, kalan mesajlar bu yüzden silinmedi. Hepsini temizlemek için \`/nuke\` kullan.`;
    await i.editReply(msg);
  }

  async function onNuke(i) {
    if (!canUse(i))
      return i.reply({ content: '❌ Bu komutu kullanma yetkin yok.', flags: EPH });

    const old = i.channel;
    if (old.type !== ChannelType.GuildText)
      return i.reply({ content: '❌ Bu komut sadece yazı kanallarında çalışır.', flags: EPH });

    await i.deferReply({ flags: EPH });

    // Kanalı aynı ayarlarla klonlayıp eskisini siler: 14 günden eski mesajlar dahil her şey gider
    const position = old.position;
    const fresh = await old.clone({ reason: `Nuke: ${i.user.tag}` });
    await fresh.setPosition(position).catch(() => {});
    swapId(old.id, fresh.id);
    await old.delete(`Nuke: ${i.user.tag}`);

    const m = await fresh.send({
      embeds: [new EmbedBuilder()
        .setColor(0xe74c3c)
        .setTitle('💥 Kanal Temizlendi')
        .setDescription(`Bu kanaldaki bütün mesajlar ${i.user} tarafından silindi.`)
        .setTimestamp()],
    });
    setTimeout(() => m.delete().catch(() => {}), 10000);
    await i.editReply(`✅ Kanal temizlendi: ${fresh}`).catch(() => {});
  }

  client.on('interactionCreate', async (i) => {
    try {
      if (!i.isChatInputCommand()) return;
      if (i.commandName === 'sil') return await onSil(i);
      if (i.commandName === 'nuke') return await onNuke(i);
    } catch (e) {
      console.error(e);
      const p = { content: '❌ Bir hata oluştu. Botun **Mesajları Yönet** ve **Kanalları Yönet** yetkisi olduğundan emin ol.', flags: EPH };
      if (i.isRepliable()) (i.deferred || i.replied ? i.followUp(p) : i.reply(p)).catch(() => {});
    }
  });

  return { commands: [sil, nuke] };
};
