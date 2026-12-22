// Preserve historical pricing for vehicles that have never been edited.
const defaultDiscounts = [{days: 10, percent: 10}, {days: 25, percent: 16.66666666}];

function dailyRate(price, days, tiers = defaultDiscounts) {
    let percent = 0;
    for (const tier of tiers) {
        if (days >= tier.days && tier.percent > 0 && tier.percent < 100) {
            percent = tier.percent;
        }
    }
    return Math.ceil(price * (1 - percent / 100));
}
