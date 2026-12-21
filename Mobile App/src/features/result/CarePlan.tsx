import { useState } from 'react';
import { View } from 'react-native';
import { pricesOf, productGroups } from '@/data/findings';
import type { Product, Recommendation } from '@/data/types';
import { Icon, type IconName } from '@/ui/Icon';
import { Group } from '@/ui/List';
import { Key } from '@/ui/Scores';
import { Message } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

const kindOf = (item: Recommendation) => (item.category.toLowerCase() === 'hair' ? 'hair' : 'skin');

export function CarePlan({ items }: { items: Recommendation[] }) {
  const [open, setOpen] = useState(0);
  if (items.length === 0) {
    return <Message icon="checkCircle" title="Nothing specific to treat" body="This scan did not suggest any extra care. Keep following your daily routine." />;
  }
  const rate = items.flatMap((i) => productGroups(i.products)).flatMap((g) => g.items).find((p) => p.exchange_rate_usd_to_inr);
  return (
    <>
      <Group inset={0}>
        {items.map((item, index) => (
          <Topic key={`${item.category}-${item.problem}`} item={item} open={open === index} onToggle={() => setOpen(open === index ? -1 : index)} />
        ))}
      </Group>
      <Text variant="caption" tone="textFaint">
        {rate ? `Prices are a guide. 1 USD = ₹${rate.exchange_rate_usd_to_inr}${rate.exchange_rate_date ? ` on ${rate.exchange_rate_date}` : ''}. ` : ''}
        Try new products on a small area first, and stop if your skin reacts.
      </Text>
    </>
  );
}

function Topic({ item, open, onToggle }: { item: Recommendation; open: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  const kind = kindOf(item);
  return (
    <View>
      <Tap onPress={onToggle} accessibilityState={{ expanded: open }} accessibilityLabel={`${item.problem}, ${kind}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.lg }}>
        <Key kind={kind} />
        <View style={{ flex: 1 }}>
          <Text variant="subheading">{item.problem}</Text>
          <Text variant="caption" tone="textFaint">
            {kind === 'hair' ? 'Hair and scalp' : 'Skin'}
          </Text>
        </View>
        <Icon name={open ? 'up' : 'down'} size={20} color={colors.textFaint} />
      </Tap>
      {open ? (
        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.xl }}>
          <Points icon="leaf" title="Try at home" items={item.home_remedies} />
          <Points icon="ban" title="Avoid" items={item.to_avoid} />
          {item.ingredients.length > 0 ? (
            <View style={{ gap: space.sm }}>
              <PartTitle icon="flask" title="Look for these ingredients" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {item.ingredients.map((name) => (
                  <View key={name} style={{ borderRadius: radius.sm, backgroundColor: kind === 'hair' ? colors.hairTint : colors.skinTint, paddingHorizontal: space.md, paddingVertical: 7 }}>
                    <Text variant="label" tone={kind === 'hair' ? 'hair' : 'skin'}>
                      {name}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
          <Points icon="help" title="Why it happens" items={item.causes} />
          {productGroups(item.products).map((group) => (
            <View key={group.title} style={{ gap: space.md }}>
              <PartTitle icon="bag" title={group.title === 'Products' ? 'Products' : `${group.title} products`} />
              {group.items.map((product) => (
                <ProductLine key={product.name} product={product} />
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function PartTitle({ icon, title }: { icon: IconName; title: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Icon name={icon} size={18} color={colors.textSoft} />
      <Text variant="label" style={{ fontWeight: '600' }}>
        {title}
      </Text>
    </View>
  );
}

function Points({ icon, title, items }: { icon: IconName; title: string; items: string[] }) {
  const { colors } = useTheme();
  if (items.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <PartTitle icon={icon} title={title} />
      {items.map((text) => (
        <View key={text} style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 9, marginLeft: 6, backgroundColor: colors.textFaint }} />
          <Text variant="label" tone="textSoft" style={{ flex: 1, fontWeight: '400', lineHeight: 22 }}>
            {text}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** `nameless` is for places that already show the product name right above. */
export function ProductLine({ product, nameless }: { product: Product; nameless?: boolean }) {
  const price = pricesOf(product);
  return (
    <View accessible style={{ flexDirection: 'row', gap: space.md }}>
      <View style={{ flex: 1, gap: 1 }}>
        {nameless ? null : <Text variant="label">{product.name}</Text>}
        {product.benefit ? (
          <Text variant="caption" tone="textFaint">
            {product.benefit}
          </Text>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', maxWidth: '38%' }}>
        <Text variant="label" style={{ textAlign: 'right' }}>
          {price.main}
        </Text>
        {price.other ? (
          <Text variant="caption" tone="textFaint">
            {price.other}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
