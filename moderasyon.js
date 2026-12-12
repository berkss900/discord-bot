const { SlashCommandBuilder, MessageFlags, InteractionContextType } = require('discord.js');

const ALLOWED_ROLES = ['1566846225884651632', '1529204461560402090'];
const EPH = MessageFlags.Ephemeral;

const canUse = (i) => i.inGuild() && i.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id));

module.exports = (client) => {
  const sil = new SlashCommandBuilder()
    .setName('sil')
    .setDescription('Kanaldan belirtilen sayıda mesaj siler')
    .setContexts(InteractionContextType.Guild)
    .addIntegerOption(o => o.setName('miktar').setDescription('Kaç mesaj silinsin? (1-100)').setMinValue(1).setMaxValue(100).setRequired(true));

  client.on('interactionCreate', async (i) => {
    try {
      if (!i.isChatInputCommand() || i.commandName !== 'sil') return;
      if (!canUse(i)) return i.reply({ content: '❌ Bu komutu kullanma yetkin yok.', flags: EPH });

      const amount = i.options.getInteger('miktar');
      await i.deferReply({ flags: EPH });
      const deleted = await i.channel.bulkDelete(amount, true);
      let msg = `🧹 **${deleted.size}** mesaj silindi.`;
      if (deleted.size < amount) msg += `\n> 14 günden eski mesajlar toplu silinemez. Hepsini temizlemek için /nuke kullan.`;
      await i.editReply(msg);
    } catch (e) {
      console.error(e);
      const p = { content: '❌ Bir hata oluştu. Botun Mesajları Yönet yetkisi olduğundan emin ol.', flags: EPH };
      if (i.isRepliable()) (i.deferred || i.replied ? i.followUp(p) : i.reply(p)).catch(() => {});
    }
  });

  return { commands: [sil] };
};
