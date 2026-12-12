const { AuditLogEvent, Events, EmbedBuilder } = require('discord.js');

// Bu rollere sahip olanlar korumadan etkilenmez
const SAFE_ROLES = ['1566846225884651632', '1529204461560402090'];
const LOG_CHANNEL = ''; // İstersen log kanalı ID'si yaz (boşsa sadece konsola yazar)

const BAN_LIMIT = 3,   BAN_WINDOW = 15000;   // 15 sn içinde 3 ban
const ROLE_LIMIT = 3,  ROLE_WINDOW = 15000;  // 15 sn içinde 3 kişiden rol alma
const SPAM_LIMIT = 5,  SPAM_WINDOW = 4000;   // 4 sn içinde 5 mesaj

module.exports = (client) => {
  const hits = new Map();      // sayaçlar
  const punished = new Set();  // aynı kişiye iki kez işlem yapmamak için

  const count = (key, windowMs, value) => {
    const now = Date.now();
    const arr = (hits.get(key) || []).filter(x => now - x.t < windowMs);
    arr.push({ t: now, v: value });
    hits.set(key, arr);
    return arr;
  };

  async function isSafe(guild, userId) {
    if (userId === client.user.id || userId === guild.ownerId) return true;
    const m = await guild.members.fetch(userId).catch(() => null);
    return !!m && m.roles.cache.some(r => SAFE_ROLES.includes(r.id));
  }

  async function log(guild, text) {
    console.log('[KORUMA]', text);
    if (!LOG_CHANNEL) return;
    const ch = await guild.channels.fetch(LOG_CHANNEL).catch(() => null);
    if (ch) ch.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('🛡️ Koruma').setDescription(text).setTimestamp()] }).catch(() => {});
  }

  async function punish(guild, userId, reason) {
    if (!userId || punished.has(userId)) return false;
    if (await isSafe(guild, userId)) return false;
    punished.add(userId);
    setTimeout(() => punished.delete(userId), 60000);
    try {
      await guild.members.ban(userId, { reason: `Koruma: ${reason}`, deleteMessageSeconds: 3600 });
      await log(guild, `<@${userId}> (\`${userId}\`) banlandı.\nSebep: **${reason}**`);
      return true;
    } catch (e) {
      await log(guild, `⚠️ <@${userId}> banlanamadı (${reason}). Botun rolü bu kişinin rolünün üstünde olmalı.`);
      return false;
    }
  }

  client.on(Events.GuildAuditLogEntryCreate, async (entry, guild) => {
    try {
      const who = entry.executorId;
      if (!who || who === client.user.id) return;
      if (await isSafe(guild, who)) return;

      switch (entry.action) {
        case AuditLogEvent.ChannelDelete:
          await punish(guild, who, 'Kanal sildi');
          break;

        case AuditLogEvent.ChannelCreate:
          if (await punish(guild, who, 'Kanal oluşturdu') && entry.targetId)
            await guild.channels.delete(entry.targetId, 'Koruma').catch(() => {});
          break;

        case AuditLogEvent.RoleDelete:
          await punish(guild, who, 'Rol sildi');
          break;

        case AuditLogEvent.MemberBanAdd: {
          const arr = count(`ban:${who}`, BAN_WINDOW, entry.targetId);
          if (arr.length >= BAN_LIMIT && await punish(guild, who, 'Toplu ban attı'))
            for (const x of arr) await guild.members.unban(x.v, 'Koruma: toplu ban geri alındı').catch(() => {});
          break;
        }

        case AuditLogEvent.MemberRoleUpdate: {
          const removed = entry.changes?.some(c => c.key === '$remove');
          if (!removed || entry.targetId === who) return;
          const arr = count(`role:${who}`, ROLE_WINDOW, entry.targetId);
          if (arr.length >= ROLE_LIMIT) await punish(guild, who, 'Toplu rol aldı');
          break;
        }
      }
    } catch (e) { console.error('Koruma hatası:', e.message); }
  });

  client.on(Events.MessageCreate, async (msg) => {
    try {
      if (!msg.guild || msg.author.bot || !msg.member) return;
      if (msg.member.roles.cache.some(r => SAFE_ROLES.includes(r.id))) return;
      if (msg.author.id === msg.guild.ownerId) return;

      if (msg.content.includes('@everyone') || msg.content.includes('@here') || msg.mentions.everyone) {
        await msg.delete().catch(() => {});
        return void await punish(msg.guild, msg.author.id, '@everyone / @here attı');
      }

      const arr = count(`spam:${msg.author.id}`, SPAM_WINDOW, msg.id);
      if (arr.length >= SPAM_LIMIT) await punish(msg.guild, msg.author.id, 'Sohbette spam yaptı');
    } catch (e) { console.error('Koruma hatası:', e.message); }
  });

  return {};
};
