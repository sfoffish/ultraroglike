// 兑换码：一次性元进度奖励，与单局存档无关。
// 已兑换的码记在 meta.redeemedCodes（归一化后），随 meta 一起持久化 / 备份。
import { awardLight } from './meta.js';

// 新增兑换码只改这张表。光粒子数值必须是安全整数（见 redeemCode 的溢出检查）。
export const REDEEM_CODES = Object.freeze({
  fategrandorder: Object.freeze({ light: 1000000 }),
});

// 兑换码不区分大小写，忽略首尾空白。
export function normalizeRedeemCode(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function isCodeRedeemed(meta, rawCode) {
  const code = normalizeRedeemCode(rawCode);
  return !!code && Array.isArray(meta?.redeemedCodes) && meta.redeemedCodes.includes(code);
}

// 纯逻辑：仅修改传入的 meta；调用方负责 saveMeta。成功时记录兑换码并加光粒子。
export function redeemCode(meta, rawCode) {
  if (!meta || typeof meta !== 'object') return { ok: false, reason: '没有可用的存档' };
  const code = normalizeRedeemCode(rawCode);
  if (!code) return { ok: false, reason: '请输入兑换码' };
  if (!Object.prototype.hasOwnProperty.call(REDEEM_CODES, code)) {
    return { ok: false, reason: '无效的兑换码' };
  }
  if (isCodeRedeemed(meta, code)) {
    return { ok: false, reason: '这个兑换码已经兑换过了，每个存档只能领取一次' };
  }
  const reward = REDEEM_CODES[code];
  const current = Number(meta.light);
  // 拒绝异常余额与任何会超出安全整数范围的加款，失败时不改余额也不记兑换。
  if (!Number.isSafeInteger(current) || current < 0 || !Number.isSafeInteger(current + reward.light)) {
    return { ok: false, reason: '光粒子数量异常，无法兑换', code };
  }
  meta.light = current;
  awardLight(meta, reward.light);
  if (!Array.isArray(meta.redeemedCodes)) meta.redeemedCodes = [];
  meta.redeemedCodes.push(code);
  return { ok: true, code, light: reward.light, balance: meta.light };
}
