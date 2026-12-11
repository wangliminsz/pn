import { request } from '/@/utils/service';

export const BUSINESS = {
	productName: 'proNotify',
	legalName: 'Ant Global Property Co., Ltd.',
	contactName: 'Daisy Chan',
	address: 'Interchange 21 Building, 399 Sukhumvit Road, Khlong Toei Nuea, Watthana, Bangkok 10110',
	phone: '+66 095 963 6888',
	email: 'antglobalproperty3@gmail.com',
	website: 'https://pronotify.site',
	hours: 'Monday–Friday, 09:00–18:00 (ICT)',
	taxId: '0105561199314'
};

export const PLAN = {
	name: 'proNotify Annual Plan',
	price: 3000,
	priceTHB: 3000,
	billingDays: 365,
	currency: 'THB',
	currencySymbol: '฿',
	provider: 'omise_promptpay',
	autoRenew: false,
	paymentMethod: 'PromptPay QR'
};

export const LEGAL_LINKS = {
	terms: '/legal/terms-of-service.html',
	privacy: '/legal/privacy-policy.html',
	refund: '/legal/refund-cancellation-policy.html',
	contact: '/legal/contact.html',
	index: '/legal/'
};

export const formatTHB = (amount: number) => `฿${amount.toLocaleString('en-US')}`;

export const formatMoney = (amount: number, symbol = '฿') => `${symbol}${amount.toLocaleString('en-US')}`;

export async function fetchPublicPlan() {
	try {
		const json: any = await request({ url: '/api/tenant/payment/public_config/', method: 'get' });
		const data = json?.data || {};
		const amount = Number(data.amount ?? data.amount_thb);
		const symbol = data.currency_symbol || (data.currency === 'USD' ? '$' : '฿');
		const price = Number.isFinite(amount) && amount > 0 ? amount : PLAN.price;
		return {
			...PLAN,
			price,
			priceTHB: price,
			billingDays: Number(data.renew_days) > 0 ? Number(data.renew_days) : PLAN.billingDays,
			currency: data.currency || PLAN.currency,
			currencySymbol: symbol,
			provider: data.provider || PLAN.provider,
			autoRenew: Boolean(data.auto_renew),
			paymentMethod: data.payment_method || PLAN.paymentMethod
		};
	} catch {
		return { ...PLAN };
	}
}
