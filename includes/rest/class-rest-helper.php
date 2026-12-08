<?php
/**
 * REST api helper.
 *
 * @since      1.0.15
 * @package    RankMath
 * @subpackage RankMath\Rest
 * @author     Rank Math <support@rankmath.com>
 */

namespace RankMath\Rest;

use WP_Error;
use RankMath\Helper;
use RankMath\Helpers\Str;
use RankMath\Helpers\DB as DB_Helper;

defined( 'ABSPATH' ) || exit;

/**
 * Rest_Helper class.
 */
class Rest_Helper {

	/**
	 * REST namespace.
	 *
	 * @var string
	 */
	const BASE = 'rankmath/v1';

	/**
	 * Determines if the current user can manage options.
	 *
	 * @return true
	 */
	public static function can_manage_options() {
		return current_user_can( 'manage_options' );
	}

	/**
	 * Checks whether a given request has permission to update redirection.
	 *
	 * @return true|WP_Error True if the request has read access, WP_Error object otherwise.
	 */
	public static function get_redirection_permissions_check() {
		if ( ! Helper::is_module_active( 'redirections' ) || ! Helper::has_cap( 'redirections' ) ) {
			return new WP_Error(
				'rest_cannot_edit',
				__( 'Sorry, you are not allowed to create/update redirection.', 'seo-by-rank-math' ),
				[ 'status' => rest_authorization_required_code() ]
			);
		}

		return true;
	}

	/**
	 * Checks whether a given request has permission to update schema.
	 *
	 * @param WP_REST_Request $request Full details about the request.
	 *
	 * @return true|WP_Error True if the request has read access, WP_Error object otherwise.
	 */
	public static function get_schema_permissions_check( $request ) {
		if ( ! Helper::is_module_active( 'rich-snippet' ) || ! Helper::has_cap( 'onpage_snippet' ) ) {
			return new WP_Error(
				'rest_cannot_edit',
				__( 'Sorry, you are not allowed to create/update schema.', 'seo-by-rank-math' ),
				[ 'status' => rest_authorization_required_code() ]
			);
		}

		return self::get_object_permissions_check( $request );
	}

	/**
	 * Checks whether a given request has permission to read types.
	 *
	 * @param WP_REST_Request $request Full details about the request.
	 *
	 * @return true|WP_Error True if the request has read access, WP_Error object otherwise.
	 */
	public static function get_object_permissions_check( $request ) {
		$object_id   = $request->get_param( 'objectID' );
		$object_type = $request->get_param( 'objectType' );

		if ( ! in_array( $object_type, [ 'post', 'term', 'user' ], true ) ) {
			return false;
		}

		// Being able to edit the object (e.g. one's own profile) is not enough.
		if ( ! self::has_metabox_capability() ) {
			return new WP_Error(
				'rest_forbidden',
				__( 'Sorry, you are not allowed to edit SEO meta.', 'seo-by-rank-math' ),
				[ 'status' => rest_authorization_required_code() ]
			);
		}

		$method = "get_{$object_type}_permissions_check";
		return self::$method( $request );
	}

	/**
	 * Whether the current user has any On-Page capability, i.e. can see the metabox.
	 *
	 * @return bool
	 */
	public static function has_metabox_capability() {
		return Helper::has_cap( 'onpage_general' ) ||
			Helper::has_cap( 'onpage_advanced' ) ||
			Helper::has_cap( 'onpage_snippet' ) ||
			Helper::has_cap( 'onpage_social' );
	}

	/**
	 * Whether the current user has the On-Page capability for the metabox tab
	 * the meta key belongs to.
	 *
	 * @param string $meta_key Full meta key, e.g. rank_math_robots.
	 *
	 * @return bool
	 */
	public static function can_edit_meta_key( $meta_key ) {
		$key = (string) preg_replace( '/^rank_math_/', '', $meta_key );

		$capability = 'onpage_general';
		if ( in_array( $key, [ 'robots', 'advanced_robots', 'canonical_url', 'breadcrumb_title' ], true ) ) {
			$capability = 'onpage_advanced';
		} elseif ( Str::starts_with( 'facebook_', $key ) || Str::starts_with( 'twitter_', $key ) ) {
			$capability = 'onpage_social';
		} elseif (
			Str::starts_with( 'snippet_', $key ) ||
			'rich_snippet' === $key ||
			Str::starts_with( 'schema', $key ) ||
			Str::starts_with( 'delete_', $key )
		) {
			$capability = 'onpage_snippet';
		}

		return Helper::has_cap( $capability );
	}

	/**
	 * Checks whether a given request has permission to read post.
	 *
	 * @param WP_REST_Request $request Full details about the request.
	 *
	 * @return true|WP_Error True if the request has read access, WP_Error object otherwise.
	 */
	public static function get_post_permissions_check( $request ) {
		$object_id = $request->get_param( 'objectID' );
		if ( $object_id === 0 ) {
			if ( ! Helper::has_cap( 'titles' ) ) {
				return new WP_Error(
					'rest_cannot_edit',
					__( 'Sorry, you are not allowed to edit homepage SEO settings.', 'seo-by-rank-math' ),
					[ 'status' => rest_authorization_required_code() ]
				);
			}
			return true;
		}

		$post = self::get_post( $object_id );
		if ( is_wp_error( $post ) ) {
			return $post;
		}

		if ( self::can_edit_post( $post ) ) {
			return true;
		}

		return new WP_Error(
			'rest_cannot_edit',
			__( 'Sorry, you are not allowed to edit this post.', 'seo-by-rank-math' ),
			[ 'status' => rest_authorization_required_code() ]
		);
	}

	/**
	 * Checks whether the current user may edit a specific object, by type and ID.
	 *
	 * ID-based counterpart to get_object_permissions_check() for callers (e.g. AJAX
	 * handlers) that only have a raw object type/ID pair, not a WP_REST_Request.
	 * Restricted to the same object types the updateMeta REST route supports.
	 *
	 * @param string $object_type Object type: 'post', 'term', or 'user'.
	 * @param int    $object_id   Object ID.
	 *
	 * @return bool
	 */
	public static function can_edit_object( $object_type, $object_id ) {
		switch ( $object_type ) {
			case 'post':
				return self::can_edit_post( $object_id );

			case 'term':
				return self::can_edit_term( $object_id );

			case 'user':
				return current_user_can( 'edit_user', $object_id );

			default:
				return false;
		}
	}

	/**
	 * Checks whether the current user may read/edit a specific post.
	 *
	 * Shared per-object capability check reused by REST routes and by
	 * WordPress Abilities API classes that return data for a single post.
	 *
	 * @param int|\WP_Post $post Post ID or post object.
	 *
	 * @return bool
	 */
	public static function can_edit_post( $post ) {
		$post = get_post( $post );
		if ( ! $post ) {
			return false;
		}

		if ( ! Helper::is_post_type_accessible( $post->post_type ) && 'rank_math_schema' !== $post->post_type ) {
			return false;
		}

		$post_type = get_post_type_object( $post->post_type );

		return (
			! is_null( $post_type ) &&
			(
				current_user_can( $post_type->cap->edit_post, $post->ID ) ||
				current_user_can( $post_type->cap->edit_others_posts )
			)
		);
	}

	/**
	 * Get the post, if the ID is valid.
	 *
	 * @param int $id Supplied ID.
	 *
	 * @return WP_Post|WP_Error Post object if ID is valid, WP_Error otherwise.
	 */
	public static function get_post( $id ) {
		$error = new WP_Error(
			'rest_post_invalid_id',
			__( 'Invalid post ID.', 'seo-by-rank-math' ),
			[ 'status' => 404 ]
		);

		if ( (int) $id <= 0 ) {
			return $error;
		}

		$post = get_post( (int) $id );
		if ( empty( $post ) || empty( $post->ID ) ) {
			return $error;
		}

		return $post;
	}

	/**
	 * Checks whether the current user may edit a specific term.
	 *
	 * @param int $term_id Term ID.
	 *
	 * @return bool
	 */
	public static function can_edit_term( $term_id ) {
		$term = self::get_term( $term_id );
		if ( is_wp_error( $term ) ) {
			return false;
		}

		return (
			in_array( $term->taxonomy, array_keys( Helper::get_accessible_taxonomies() ), true ) &&
			current_user_can( get_taxonomy( $term->taxonomy )->cap->edit_terms, $term_id )
		);
	}

	/**
	 * Checks whether a given request has permission to read term.
	 *
	 * @param WP_REST_Request $request Full details about the request.
	 *
	 * @return true|WP_Error True if the request has read access, WP_Error object otherwise.
	 */
	public static function get_term_permissions_check( $request ) {
		$term_id = $request->get_param( 'objectID' );

		if ( self::can_edit_term( $term_id ) ) {
			return true;
		}

		return new WP_Error(
			'rest_cannot_edit',
			__( 'Sorry, you are not allowed to edit this term.', 'seo-by-rank-math' ),
			[ 'status' => rest_authorization_required_code() ]
		);
	}

	/**
	 * Get the term, if the ID is valid.
	 *
	 * @param int $id Supplied ID.
	 *
	 * @return WP_Term|WP_Error Term object if ID is valid, WP_Error otherwise.
	 */
	public static function get_term( $id ) {
		$error = new WP_Error(
			'rest_term_invalid_id',
			__( 'Invalid term ID.', 'seo-by-rank-math' ),
			[ 'status' => 404 ]
		);

		if ( (int) $id <= 0 ) {
			return $error;
		}

		global $wpdb;
		$term = DB_Helper::get_row( $wpdb->prepare( "SELECT t.* FROM $wpdb->term_taxonomy AS t WHERE t.term_id = %d LIMIT 1", $id ) );
		if ( empty( $term ) || empty( $term->term_id ) ) {
			return $error;
		}

		return $term;
	}

	/**
	 * Checks whether a given request has permission to read user.
	 *
	 * @param WP_REST_Request $request Full details about the request.
	 *
	 * @return true|WP_Error True if the request has read access, WP_Error object otherwise.
	 */
	public static function get_user_permissions_check( $request ) {
		$user_id = $request->get_param( 'objectID' );
		return current_user_can( 'edit_user', $user_id ) && Helper::get_settings( 'titles.author_add_meta_box' );
	}

	/**
	 * Param emptiness validate callback.
	 *
	 * @param mixed $param Param to validate.
	 *
	 * @return boolean
	 */
	public static function is_param_empty( $param ) {
		if ( empty( $param ) ) {
			return new WP_Error(
				'param_value_empty',
				esc_html__( 'Sorry, field is empty which is not allowed.', 'seo-by-rank-math' )
			);
		}
		return true;
	}

	/**
	 * Checks whether a given request has permission to update settings.
	 *
	 * @param WP_REST_Request $request Full details about the request.
	 *
	 * @return true|WP_Error True if the request has read access, WP_Error object otherwise.
	 */
	public static function can_manage_settings( $request ) {
		$type = $request->get_param( 'type' );
		$type = $type === 'instant-indexing' ? 'general' : $type;
		return $type === 'roleCapabilities' ? current_user_can( 'rank_math_role_manager' ) : current_user_can( "rank_math_$type" );
	}

	/**
	 * Param emptiness validate callback.
	 *
	 * @param mixed $param Param to validate.
	 *
	 * @return boolean
	 */
	public static function is_valid_string( $param ) {
		if ( empty( $param ) ) {
			return new WP_Error(
				'param_value_empty',
				esc_html__( 'Sorry, field is empty which is not allowed.', 'seo-by-rank-math' )
			);
		}

		return self::is_alphanumerical( $param );
	}

	/**
	 * Check the alphanumerical string.
	 *
	 * @param mixed $param Param to validate.
	 *
	 * @return boolean
	 */
	public static function is_alphanumerical( $param ) {
		if ( ! preg_match( '/^[a-zA-Z0-9]+$/', $param ) ) {
			return new WP_Error(
				'param_value_empty',
				esc_html__( 'Sorry, the field contains invalid characters.', 'seo-by-rank-math' )
			);
		}
		return true;
	}

	/**
	 * Compare a secret sent in a request with the stored one, in constant time.
	 *
	 * Fails closed: both values must be non-empty strings. Use this for every
	 * route that accepts the site API key (or other registration data) as its credential.
	 *
	 * @param mixed $known    The stored value.
	 * @param mixed $provided The value sent in the request.
	 *
	 * @return bool
	 */
	public static function secrets_match( $known, $provided ) {
		if ( ! is_string( $known ) || ! is_string( $provided ) || '' === $known || '' === $provided ) {
			return false;
		}

		return hash_equals( $known, $provided );
	}
}
