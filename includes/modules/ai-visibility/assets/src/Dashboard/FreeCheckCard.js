/**
 * Empty dashboard for a free account whose free check is still available.
 *
 * @since 1.0.284
 */

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n'
import { createInterpolateElement } from '@wordpress/element'

/**
 * Internal dependencies
 */
import Button from '../shared/components/Button'
import { getUpgradeUrl } from '../utils/upgradeLinks'
import { trackEvent } from '../utils/tracking'
import './FreeCheckCard.scss'

const TRIGGER = 'free_check_card'

const FreeCheckCard = ( { onStart } ) => {
	const ns = 'rank-math-ai-visibility-free-check'

	return (
		<div className={ ns }>
			<h2 className={ `${ ns }__title` }>
				{ __( 'Are AI tools recommending your brand?', 'seo-by-rank-math' ) }
			</h2>
			<p className={ `${ ns }__lead` }>
				{ __( 'See your AI Visibility score, how AI tools talk about your brand, and which competitors they name next to you.', 'seo-by-rank-math' ) }
			</p>

			<Button variant="primary" className={ `${ ns }__cta` } onClick={ onStart }>
				{ __( 'Analyze my brand for free', 'seo-by-rank-math' ) }
			</Button>

			<p className={ `${ ns }__hint` }>
				{ __( 'You get 1 free analysis. Make sure your brand name and website are correct.', 'seo-by-rank-math' ) }
			</p>

			<p className={ `${ ns }__foot` }>
				{ createInterpolateElement(
					__( 'The results won’t update later. To track changes over time or add more brands, <link>choose a Rank Math AI plan</link>.', 'seo-by-rank-math' ),
					{
						link: (
							// eslint-disable-next-line jsx-a11y/anchor-has-content -- text comes from the translated string.
							<a
								href={ getUpgradeUrl( TRIGGER ) }
								target="_blank"
								rel="noopener noreferrer"
								onClick={ () => trackEvent( 'upgrade_message_clicked', {
									limit: 'ai_visibility',
									plan: 'all',
									trigger: TRIGGER,
								} ) }
							/>
						),
					}
				) }
			</p>
		</div>
	)
}

export default FreeCheckCard
