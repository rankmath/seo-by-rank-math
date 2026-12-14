<?php
/**
 * Account REST API controller: proxies the backend's plan rules and stores free-plan notice state.
 *
 * @since      1.0.284
 * @package    RankMath
 * @subpackage RankMath\AI_Visibility\Api
 * @author     Rank Math <support@rankmath.com>
 */

namespace RankMath\AI_Visibility\Api;

use WP_REST_Server;
use WP_REST_Request;

defined( 'ABSPATH' ) || exit;

/**
 * Account_Controller class.
 */
class Account_Controller extends Base_Controller {

	/**
	 * User meta key for the closed free-plan notices.
	 */
	const NOTICES_META_KEY = 'rank_math_ai_visibility_notices';

	/**
	 * Free-plan notices a user can close.
	 */
	const NOTICES = [ 'ready', 'week' ];

	/**
	 * Register routes.
	 */
	public function register_routes() {
		register_rest_route(
			$this->namespace,
			'/me',
			[
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => [ $this, 'get_me' ],
				'permission_callback' => [ $this, 'check_admin_permission' ],
			]
		);

		register_rest_route(
			$this->namespace,
			'/notices/(?P<notice>' . implode( '|', self::NOTICES ) . ')',
			[
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => [ $this, 'dismiss_notice' ],
				'permission_callback' => [ $this, 'check_admin_permission' ],
				'args'                => [
					'notice' => [
						'description'       => esc_html__( 'Notice to mark as closed.', 'seo-by-rank-math' ),
						'type'              => 'string',
						'required'          => true,
						'enum'              => self::NOTICES,
						'sanitize_callback' => 'sanitize_key',
						'validate_callback' => 'rest_validate_request_arg',
					],
				],
			]
		);
	}

	/**
	 * Plan and capabilities from the backend. Not cached: the backend detects upgrades on this request.
	 *
	 * @param WP_REST_Request $request Request.
	 *
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function get_me( $request ) {
		$result = $this->remote_request( 'GET', '/api/v1/me' );

		if ( is_wp_error( $result ) ) {
			return $result;
		}

		return $this->success(
			[
				'plan'         => $result['plan'] ?? null,
				'capabilities' => $result['capabilities'] ?? new \stdClass(),
				'notices'      => self::get_notices(),
			]
		);
	}

	/**
	 * Mark a free-plan banner as closed for the current user.
	 *
	 * @param WP_REST_Request $request Request.
	 *
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function dismiss_notice( $request ) {
		$notice = sanitize_key( (string) $request->get_param( 'notice' ) );
		if ( ! in_array( $notice, self::NOTICES, true ) ) {
			return $this->error( 'aiv_bad_request', __( 'Unknown notice.', 'seo-by-rank-math' ), 400 );
		}

		$notices = self::get_notices();
		if ( empty( $notices[ $notice ] ) ) {
			$notices[ $notice ] = time();
			update_user_meta( get_current_user_id(), self::NOTICES_META_KEY, $notices );
		}

		return $this->success( [ 'notices' => $notices ] );
	}

	/**
	 * Notice => time it was closed (0 = open).
	 *
	 * @return array
	 */
	public static function get_notices() {
		$stored = get_user_meta( get_current_user_id(), self::NOTICES_META_KEY, true );
		$stored = is_array( $stored ) ? $stored : [];

		$notices = [];
		foreach ( self::NOTICES as $notice ) {
			$notices[ $notice ] = isset( $stored[ $notice ] ) ? absint( $stored[ $notice ] ) : 0;
		}

		return $notices;
	}
}
