<template>
	<div class="signup-page">
		<div v-if="redirecting" class="redirect-overlay">
			<el-icon class="spin"><ele-Loading /></el-icon>
			<span>{{ $t('message.pages.signup.creemRedirecting') }}</span>
		</div>
		<header class="signup-header">
			<img :src="siteLogo" class="brand-mark" />
		</header>

		<main class="signup-panel">
			<div class="signup-card" style="max-width: 460px">
				<div class="card-head">
					<!-- <img :src="siteLogo" class="card-logo" /> -->
					<h1 class="card-title" v-if="!paid && !chargeFailed">{{ $t('message.pages.signup.activateTitle') }}</h1>
					<h1 class="card-title" v-else-if="chargeFailed">{{ $t('message.pages.signup.activateFailed') }}</h1>
					<h1 class="card-title" v-else>{{ $t('message.pages.signup.activateSuccess') }}</h1>
					<!-- <p class="card-subtitle" v-if="!paid && !chargeFailed">付费后立即创建你的租户账号</p> -->
				</div>

				<!-- 加载中 -->
				<div v-if="loading" class="center-loading">
					<el-icon class="spin"><ele-Loading /></el-icon>
					<p>{{ $t('message.pages.signup.loading') }}</p>
				</div>

				<!-- 从 Creem 回跳, 正在确认支付结果 -->
				<div v-else-if="confirming && !paid && !chargeFailed" class="center-loading">
					<el-icon class="spin"><ele-Loading /></el-icon>
					<p>{{ $t('message.pages.signup.creemReturnConfirm') }}</p>
				</div>

				<!-- 试用已开通(老用户补开 / 自动开通) -->
				<div v-else-if="trialInfo" class="success-box">
					<div class="done-ico ok"><el-icon><ele-CircleCheck /></el-icon></div>
					<h2 class="card-title">{{ $t('message.pages.signup.trialActivatedTitle') }}</h2>
					<p class="card-subtitle">{{ $t('message.pages.signup.trialActivatedSubtitle', { company, days: trialInfo.trial_days || config.signup_trial_days || 14 }) }}</p>
					<div class="card-actions">
						<el-button type="primary" round @click="relogin">{{ $t('message.pages.signup.goLogin') }}</el-button>
					</div>
				</div>

				<!-- 免付费开通模式(超管关闭"付费开通"开关) -->
				<div v-else-if="freeMode" class="success-box">
					<div class="done-ico ok"><el-icon><ele-CircleCheck /></el-icon></div>
					<h2 class="card-title">{{ $t('message.pages.signup.freeActivateTitle') }}</h2>
					<p class="card-subtitle">{{ $t('message.pages.signup.freeActivateSubtitle', { company }) }}</p>
					<div class="card-actions">
						<el-button type="primary" round :loading="activatingFree" @click="activateFree(false)">
							{{ $t('message.pages.signup.freeActivateBtn') }}
						</el-button>
					</div>
				</div>

				<!-- 已付款成功 -->
				<div v-else-if="paid" class="success-box">
					<div class="done-ico ok"><el-icon><ele-CircleCheck /></el-icon></div>
					<p class="card-subtitle">{{ $t('message.pages.signup.activated', { company, days: renewDays }) }}</p>
					<div class="card-actions">
						<el-button type="primary" round @click="relogin">{{ $t('message.pages.signup.relogin') }}</el-button>
					</div>
					<!-- <p class="small-note">为加载你的账号权限，请重新登录一次</p> -->
				</div>

				<!-- 超时/失败 -->
				<div v-else-if="chargeFailed" class="success-box">
					<div class="done-ico fail"><el-icon><ele-WarningFilled /></el-icon></div>
					<p class="card-subtitle">{{ isCreem ? $t('message.pages.signup.paymentVoidCreem') : $t('message.pages.signup.paymentVoid') }}</p>
					<div class="card-actions">
						<el-button type="primary" round @click="regenerate">{{ isCreem ? $t('message.pages.signup.regenerateCreem') : $t('message.pages.signup.regenerate') }}</el-button>
					</div>
				</div>

				<!-- 待支付 -->
				<div v-else>
					<!-- 金额 -->
					<div class="amount-card">
						<!-- <div class="amount-label">开通费用</div> -->
						<div class="amount-val">
							{{ config.currency_symbol || '฿' }} {{ Number(config.amount || config.amount_thb || 0).toLocaleString() }}
							<span class="unit">{{ $t('message.pages.signup.unitCurrency', { currency: config.currency || 'THB', days: config.renew_days }) }}</span>
						</div>
						<!-- <div class="amount-desc">包含你的租户账号，首年使用费</div> -->
					</div>

					<div class="checkout-terms">
						<div class="checkout-terms-head">
							<b>One-time annual payment</b>
							<span>{{ renewDays }} days · No auto-renewal</span>
						</div>
						<p>
							Your plan ends after {{ renewDays }} days. proNotify does not store your payment details and will not charge you automatically. By paying, you agree to our
							<a href="/legal/terms-of-service.html" target="_blank" rel="noopener">Terms of Service</a>,
							<a href="/legal/refund-cancellation-policy.html" target="_blank" rel="noopener">Cancellation &amp; Refund Policy</a>
							and <a href="/legal/privacy-policy.html" target="_blank" rel="noopener">Privacy Policy</a>.
						</p>
					</div>

					<!-- 倒计时 (仅二维码支付) -->
					<div class="timer">
						<span class="timer-label">{{ $t('message.pages.signup.timeLeft') }}</span>
						<b class="timer-num" :class="{ 'timer-near': countdown <= 60 }">{{ formattedCountdown }}</b>
					</div>

					<!-- Creem hosted checkout -->
					<div v-if="isCreem" class="creem-card">
						<div class="creem-brand">Creem</div>
						<div v-if="(!charge || !charge.checkout_url) && config.dev_mode" class="creem-desc">{{ $t('message.pages.signup.creemDevNoUrl') }}</div>
						<el-button type="primary" round :loading="redirecting" :disabled="redirecting || !charge || !charge.checkout_url" @click="goCreem">
							{{ redirecting ? $t('message.pages.signup.creemRedirecting') : $t('message.pages.signup.creemRedirect') }}
						</el-button>
						<div v-if="polling" class="creem-wait">
							<el-icon class="spin"><ele-Loading /></el-icon>
							<span>{{ $t('message.pages.signup.creemWaiting') }}</span>
						</div>
						<div v-if="config.dev_mode || config.test_mode" class="creem-dev">
							<el-button size="small" :loading="simulating" @click="simulate">{{ $t('message.pages.signup.simulateBtn') }}</el-button>
						</div>
					</div>

					<!-- PromptPay 二维码 -->
					<div v-else class="qr-card">
						<img v-if="charge && charge.qr_code_url" :src="charge.qr_code_url" alt="PromptPay QR" class="qr-img" loading="lazy" />
						<div v-else class="qr-placeholder">
							<el-icon><ele-Wallet /></el-icon>
							<div>{{ $t('message.pages.signup.verifying') }}</div>
						</div>
						<div class="qr-tip">{{ $t('message.pages.payment.qrTip') }}</div>
					</div>

					<!-- 操作 -->
					<div class="actions">
						<div class="dev-sim" v-if="!isCreem && (config.dev_mode || config.test_mode)">
							<span class="dev-label">{{ config.dev_mode ? '开发模式' : '测试模式' }}</span>
							<el-button size="small" :loading="simulating" @click="simulate">{{ $t('message.pages.signup.simulateBtn') }}</el-button>
						</div>
					</div>
				</div>
			</div>
		</main>

		<footer class="signup-footer">
			<nav class="signup-legal" aria-label="Legal links">
				<a href="/#/welcome">About proNotify</a>
				<a href="/legal/terms-of-service.html">Terms of Service</a>
				<a href="/legal/privacy-policy.html">Privacy Policy</a>
				<a href="/legal/refund-cancellation-policy.html">Cancellation &amp; Refunds</a>
				<a href="/legal/contact.html">Contact</a>
			</nav>
			<p>{{ $t('message.pages.signup.footer') }}</p>
		</footer>
	</div>
</template>

<script lang="ts" setup name="signupActivate">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { storeToRefs } from 'pinia';
import { NextLoading } from '/@/utils/loading';
import { SystemConfigStore } from '/@/stores/systemConfig';
import { Session } from '/@/utils/storage';
import { useUserInfo } from '/@/stores/userInfo';
import logoBlackTrans from '/@/assets/img/proNotify_logo_black_trans.png';
import _ from 'lodash-es';
import { CreateSignupPayment, GetPaymentStatus, SimulatePayment, GetPaymentConfig, ActivateFree } from './api';

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const { systemConfig } = storeToRefs(SystemConfigStore());
const { userInfos } = storeToRefs(useUserInfo());
const siteLogo = computed(() => {
	if (!_.isEmpty(systemConfig.value['login.site_logo'])) return systemConfig.value['login.site_logo'];
	return logoBlackTrans;
});

const loading = ref(false);
const creating = ref(false);
const simulating = ref(false);
const redirecting = ref(false);
const polling = ref(false);
const confirming = ref(false);
const activatingFree = ref(false);
const freeMode = ref(false);
const config = ref<any>({ provider: '', enabled: false, amount: 0, amount_thb: 0, currency: 'THB', currency_symbol: '฿', renew_days: 365, expire_seconds: 900, dev_mode: false, test_mode: false, signup_require_payment: true, signup_trial_days: 14 });
const charge = ref<any>(null);
const paidInfo = ref<any>(null);
const trialInfo = ref<any>(null);
const chargeFailed = ref(false);
const company = ref('');

const paid = computed(() => !!paidInfo.value);
const renewDays = computed(() => config.value.renew_days || 365);
const isCreem = computed(() => config.value.provider === 'creem');

// 倒计时
const countdown = ref(config.value.expire_seconds || 900);
let countdownTimer: any = null;
const formattedCountdown = computed(() => {
	const s = Math.max(0, countdown.value);
	return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
});
const startCountdown = () => {
	if (countdownTimer) clearInterval(countdownTimer);
	countdown.value = config.value.expire_seconds || 900;
	countdownTimer = setInterval(() => {
		countdown.value -= 1;
		if (countdown.value <= 0) {
			clearInterval(countdownTimer);
			countdownTimer = null;
			chargeFailed.value = true;
			polling.value = false;
		}
	}, 1000);
};
const stopCountdown = () => {
	if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
};

let pollTimer: any = null;

const create = async () => {
	creating.value = true;
	chargeFailed.value = false;
	try {
		const res: any = await CreateSignupPayment();
		if (res.code === 2000 && res.data) {
			charge.value = res.data;
			if (res.data.provider) config.value.provider = res.data.provider;
			company.value = res.data.company || '';
			if (res.data.expire_seconds) config.value.expire_seconds = res.data.expire_seconds;
			polling.value = !isCreem.value;
			startCountdown();
			startPoll(res.data.charge_id);
		} else if (res.code === 2000 && res.data?.paid) {
			paidInfo.value = res.data;
		} else {
			ElMessage.warning(res.msg || t('message.pages.payment.createPaymentFailed'));
			// 例如已开通(已有租户): 引导回工作台
			if (res.msg && res.msg.includes('已付费')) {
				setTimeout(() => router.push('/home'), 1200);
			}
		}
	} catch (e) {
		ElMessage.error(t('message.pages.payment.createPaymentFailed'));
	} finally {
		creating.value = false;
	}
};

const regenerate = async () => {
	stopCountdown();
	if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
	charge.value = null;
	await create();
};

const goCreem = () => {
	const url = charge.value && charge.value.checkout_url;
	if (!url || redirecting.value) return;
	redirecting.value = true;
	// 先让 loading 遮罩渲染出来, 再跳转外部收银台
	setTimeout(() => {
		try {
			window.location.href = url;
		} catch {
			redirecting.value = false;
		}
	}, 60);
	setTimeout(() => { redirecting.value = false; }, 8000);
};

const clearPaymentReturnQuery = () => {
	try {
		const params = new URLSearchParams(window.location.search);
		let changed = false;
		['request_id', 'checkout_id', 'order_id', 'customer_id', 'product_id', 'signature'].forEach((key) => {
			if (params.has(key)) {
				params.delete(key);
				changed = true;
			}
		});
		if (changed) {
			const qs = params.toString();
			history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
		}
	} catch {
		/* ignore */
	}
};

const returnedCheckoutId = () => {
	const fromRoute = (route.query?.checkout_id as string) || '';
	let fromSearch = '';
	try {
		fromSearch = new URLSearchParams(window.location.search).get('checkout_id') || '';
	} catch {
		/* ignore */
	}
	if (fromSearch) clearPaymentReturnQuery();
	return fromRoute || fromSearch;
};

const doStatus = async (charge_id: string) => {
	try {
		const res: any = await GetPaymentStatus(charge_id);
		if (res.code === 2000 && res.data) {
			if (res.data.purpose && res.data.purpose !== 'signup') {
				// 旧 URL 上的续费 checkout 被带到注册支付页: 忽略
				charge.value = null;
				paidInfo.value = null;
				chargeFailed.value = false;
				confirming.value = false;
				polling.value = false;
				stopCountdown();
				if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
				if (userInfos.value.tenant_id) {
					router.replace('/home');
				} else {
					await create();
				}
				return;
			}
			if (res.data.paid) {
				paidInfo.value = res.data;
				confirming.value = false;
				polling.value = false;
				stopCountdown();
				if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
			} else if (res.data.failed || res.data.expired) {
				chargeFailed.value = true;
				confirming.value = false;
				polling.value = false;
				stopCountdown();
				if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
			}
		}
	} catch (e) {
		/* 忽略轮询错误 */
	}
};

const startPoll = (charge_id: string) => {
	if (pollTimer) clearInterval(pollTimer);
	pollTimer = setInterval(() => doStatus(charge_id), 3000);
};

const simulate = async () => {
	if (!charge.value?.charge_id) return;
	simulating.value = true;
	try {
		const res: any = await SimulatePayment(charge.value.charge_id);
		if (res.code === 2000 && res.data && res.data.paid) {
			paidInfo.value = { ...res.data };
			polling.value = false;
			stopCountdown();
			if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
		} else {
			ElMessage.warning(t('message.pages.payment.simulateFailed'));
		}
	} catch (e) {
		ElMessage.error(t('message.pages.payment.simulateRequestFailed'));
	} finally {
		simulating.value = false;
	}
};

const relogin = () => {
	Session.clear();
	router.push('/login');
};

const activateFree = async (auto = false) => {
	activatingFree.value = true;
	try {
		const res: any = await ActivateFree();
		if (res.code === 2000) {
			trialInfo.value = res.data || { trial_days: config.value.signup_trial_days };
			company.value = res.data?.company || company.value || userInfos.value.name || '';
			freeMode.value = false;
			if (!auto) ElMessage.success(res.msg || t('message.pages.signup.activateSuccess'));
		} else {
			ElMessage.warning(res.msg || t('message.pages.signup.activateFailed'));
		}
	} catch (e) {
		ElMessage.error(t('message.pages.payment.createPaymentFailed'));
	} finally {
		activatingFree.value = false;
	}
};

onMounted(async () => {
	// 关掉全局 loading(登录后 initBackEndControlRoutes 会 start, 本页无 layout 不会自动 done)
	NextLoading.done();
	loading.value = true;
	try {
		const res: any = await GetPaymentConfig();
		if (res.code === 2000) config.value = { ...config.value, ...(res.data || {}) };
	} finally {
		loading.value = false;
	}
	const returnedId = returnedCheckoutId();
	if (returnedId) {
		// 刚完成支付回跳: 只显示"确认支付中", 不要先闪一下开通卡片
		confirming.value = true;
		charge.value = { charge_id: returnedId };
		polling.value = true;
		await doStatus(returnedId);
		if (!paidInfo.value && !chargeFailed.value) startPoll(returnedId);
		return;
	}
	// 已经有租户(支付成功后重新登录/旧 redirect): 直接进工作台, 不要再次显示开通页
	if (userInfos.value.tenant_id) {
		router.replace('/home');
		return;
	}
	// 试用模式: 老用户(已验证但无租户)自动补开试用租户
	if (config.value.signup_require_payment === false) {
		freeMode.value = true;
		await activateFree(true);
		return;
	}
	if (config.value.enabled) {
		await create();
	}
});

onBeforeUnmount(() => {
	stopCountdown();
	if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
});
</script>

<style scoped lang="scss">
@import './styles';

.spin { font-size: 40px; color: #409eff; animation: spin 1s linear infinite; }
.redirect-overlay {
	position: fixed;
	inset: 0;
	z-index: 3000;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 12px;
	background: rgba(10, 10, 12, 0.78);
	backdrop-filter: blur(2px);
	font-size: 14px;
	color: #f4f4f5;
	.spin { font-size: 30px; }
}
.loading-box, .center-loading { text-align: center; padding: 30px 0; p { color: var(--pn-muted); } }
.success-box { text-align: center; }
.done-ico {
	font-size: 52px;
	margin: 10px 0 4px;
	&.ok { color: #67c23a; }
	&.fail { color: #f56c6c; }
}
.small-note { margin-top: 10px; font-size: 12px; color: var(--pn-faint); }

.amount-card {
	text-align: center;
	margin-bottom: 14px;
	.amount-label { font-size: 13px; color: var(--pn-muted); margin-bottom: 4px; }
	.amount-val {
		font-size: 30px;
		font-weight: 600;
		color: #f0f0f1;
		.unit { font-size: 12px; color: var(--pn-muted); font-weight: 400; margin-left: 8px; }
	}
	.amount-desc { margin-top: 4px; font-size: 12px; color: var(--pn-faint); }
}

.checkout-terms {
	margin: 0 0 14px;
	padding: 12px 14px;
	border: 1px solid #2f3b48;
	border-radius: 10px;
	background: rgba(64, 158, 255, 0.06);
	text-align: left;

	.checkout-terms-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 6px;
		margin-bottom: 6px;

		b { font-size: 13px; color: #e8e8ea; }
		span { font-size: 11px; color: #9ec9ff; }
	}

	p {
		margin: 0;
		font-size: 11px;
		line-height: 1.65;
		color: #9ba0a6;
	}

	a {
		color: #8ec5ff;
		text-decoration: underline;
	}
}

.timer {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	font-size: 13px;
	color: #b1b4b8;
	margin-bottom: 14px;
	.timer-label { color: #8f9297; }
	.timer-num {
		font-family: monospace;
		font-size: 15px;
		color: #b9bcc2;
		font-weight: 600;
		&.timer-near { color: #e6a23c; }
	}
}

.creem-card {
	background: #1a1a1c;
	border: 1px solid #2a2a2a;
	border-radius: 12px;
	padding: 22px 18px;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 12px;
	margin-bottom: 8px;

	.creem-brand {
		font-size: 22px;
		font-weight: 700;
		letter-spacing: 0.5px;
		color: #f4f4f5;
	}
	.creem-desc {
		font-size: 13px;
		line-height: 1.6;
		color: #b1b4b8;
		text-align: center;
	}
	.creem-wait {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		color: #e6a23c;
	}
}

.qr-card {
	background: #1a1a1c;
	border: 1px solid #2a2a2a;
	border-radius: 12px;
	padding: 14px;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 10px;

	.qr-img {
		width: 190px;
		height: 190px;
		object-fit: contain;
		border-radius: 8px;
		background: #fff;
	}
	.qr-placeholder {
		width: 190px;
		height: 190px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		color: #b1b4b8;
		font-size: 13px;
		border: 1px dashed #3a3a3a;
		border-radius: 8px;
		.el-icon { font-size: 36px; color: #409eff; }
	}
	.qr-tip { font-size: 12px; color: #8f9297; }
}

.actions {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 10px;
	margin-top: 16px;

	.paid-waiting {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		color: #b1b4b8;
		.spin { font-size: 15px; }
	}
	.dev-sim {
		font-size: 12px;
		color: #8f9297;
		.dev-label { margin-right: 6px; }
	}
}

@keyframes spin {
	from { transform: rotate(0deg); }
	to { transform: rotate(360deg); }
}
</style>