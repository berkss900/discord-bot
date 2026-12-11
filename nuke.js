const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  MessageFlags,
  EmbedBuilder
} = require('discord.js');

const REVIEW_ROLES = [
  '1566846225884651632',
  '1529204461560402090'
];

const nukeCommand = new SlashCommandBuilder()
  .setName('nuke')
  .setDescription('Kanalı temizler');

async function hasPermission(i) {
  const member = await i.guild.members.fetch(i.user.id);
  return REVIEW_ROLES.some(role => member.roles.cache.has(role));
}

async function handleNuke(i) {
  if (!await hasPermission(i)) {
    return i.reply({
      content: '❌ Bu komutu kullanma yetkin yok.',
      flags: MessageFlags.Ephemeral
    });
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('nuke_confirm')
      .setLabel('Onayla')
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId('nuke_cancel')
      .setLabel('İptal')
      .setStyle(ButtonStyle.Secondary)
  );

  await i.reply({
    content: '⚠️ Bu kanaldaki mesajlar silinecek. Emin misin?',
    components: [row],
    flags: MessageFlags.Ephemeral
  });
}

async function handleNukeButton(i) {
  if (!['nuke_confirm', 'nuke_cancel'].includes(i.customId)) return;

  if (!await hasPermission(i)) {
    return i.reply({
      content: '❌ Yetkin yok.',
      flags: MessageFlags.Ephemeral
    });
  }

  if (i.customId === 'nuke_cancel') {
    return i.update({
      content: '❌ İşlem iptal edildi.',
      components: []
    });
  }

  const channel = i.channel;

  if (!channel || channel.type !== ChannelType.GuildText) {
    return i.update({
      content: '❌ Bu işlem sadece yazı kanallarında kullanılabilir.',
      components: []
    });
  }

  await i.update({
    content: '⏳ Kanal temizleniyor...',
    components: []
  });

  try {
    const newChannel = await channel.clone({
      reason: `/nuke - ${i.user.tag}`
    });

    await newChannel.setPosition(channel.position);
    await channel.delete('Nuke işlemi');

    const embed = new EmbedBuilder()
      .setColor(0xe74c3c)
      .setTitle('💥 Kanal Temizlendi')
      .setDescription(`Kanal ${i.user} tarafından temizlendi.`)
      .setTimestamp();

    await newChannel.send({ embeds: [embed] });
  } catch (error) {
    console.error('Nuke hatası:', error);
  }
}

module.exports = {
  nukeCommand,
  handleNuke,
  handleNukeButton
};
