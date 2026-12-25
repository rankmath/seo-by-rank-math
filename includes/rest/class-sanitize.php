<?php
/**
 * The Global functionality of the plugin.
 *
 * Defines the functionality loaded on admin.
 *
 * @since      1.0.15
 * @package    RankMath
 * @subpackage RankMath\Rest
 * @author     Rank Math <support@rankmath.com>
 */

namespace RankMath\Rest;

use RankMath\CMB2;

defined( 'ABSPATH' ) || exit;

/**
 * Admin class.
 */
class Sanitize {

	/**
	 * Main instance
	 *
	 * Ensure only one instance is loaded or can be loaded.
	 *
	 * @return Sanitize
	 */
	public static function get() {
		static $instance;

		if ( is_null( $instance ) && ! ( $instance instanceof Sanitize ) ) {
			$instance = new Sanitize();
		}

		return $instance;
	}

	/**
	 * Sanitize value
	 *
	 * @param string $field_id Field id to sanitize.
	 * @param mixed  $value    Field value.
	 *
	 * @return mixed  Sanitized value.
	 */
	public function sanitize( $field_id, $value ) {
		$sanitized_value = '';
		switch ( $field_id ) {
			case 'rank_math_title':
			case 'rank_math_description':
			case 'rank_math_snippet_name':
			case 'rank_math_snippet_desc':
			case 'rank_math_facebook_title':
			case 'rank_math_facebook_description':
			case 'rank_math_twitter_title':
			case 'rank_math_twitter_description':
				$sanitized_value = self::strip_all_tags( $value );
				break;
			case 'rank_math_focus_keyword':
				$sanitized_value = self::sanitize_focus_keyword( $value );
				break;
			case 'rank_math_snippet_recipe_ingredients':
			case 'rank_math_snippet_recipe_instructions':
			case 'rank_math_snippet_recipe_single_instructions':
				$sanitized_value = $this->sanitize_textarea( $field_id, $value );
				break;
			case 'rank_math_canonical_url':
				$sanitized_value = esc_url_raw( $value );
				break;
			case 'rank_math_snippet_job_description':
				$sanitized_value = wp_kses(
					$value,
					[
						'br' => [],
						'p'  => [],
						'ul' => [],
						'li' => [],
					]
				);
				break;
			case 'rank_math_snippet_answer':
				$sanitized_value = wp_kses(
					$value,
					[
						'h1'     => [],
						'h2'     => [],
						'h3'     => [],
						'h4'     => [],
						'h5'     => [],
						'h6'     => [],
						'br'     => [],
						'ol'     => [],
						'ul'     => [],
						'li'     => [],
						'a'      => [
							'href'   => [],
							'target' => [],
							'rel'    => [],
						],
						'p'      => [],
						'b'      => [],
						'i'      => [],
						'div'    => [],
						'strong' => [],
						'em'     => [],
					]
				);
				break;
			default:
				$sanitized_value = is_array( $value ) ? $this->loop_sanitize( $value ) : CMB2::sanitize_textfield( $value );
		}

		return $sanitized_value;
	}

	/**
	 * Sanitize Textarea field
	 *
	 * @param string $field_id Field id to sanitize.
	 * @param mixed  $value    Field value.
	 *
	 * @return mixed  Sanitized value.
	 */
	public function sanitize_textarea( $field_id, $value ) {
		return is_array( $value ) ? $this->loop_sanitize( $value, 'sanitize_textarea' ) : sanitize_textarea_field( $value );
	}

	/**
	 * Sanitize array
	 *
	 * @param array $values  Field value.
	 * @param array $method Sanitize Method.
	 *
	 * @return mixed  Sanitized value.
	 */
	public function loop_sanitize( $values, $method = 'sanitize' ) {
		$sanitized_value = [];
		$type            = $values['@type'] ?? '';

		foreach ( $values  as $key => $value ) {
			$field_id = $key;

			if ( 'Answer' === $type && 'text' === $key ) {
				$field_id = 'rank_math_snippet_answer';
			}

			if ( 'JobPosting' === $type && 'description' === $key ) {
				$field_id = 'rank_math_snippet_job_description';
			}

			$sanitized_value[ CMB2::sanitize_textfield( $key ) ] = is_array( $value ) ? $this->loop_sanitize( $value, $method ) : $this->$method( $field_id, $value );
		}

		return $sanitized_value;
	}

	/**
	 * Strip markup from a plain-text SEO field.
	 *
	 * Entities are decoded first so encoded tags (e.g. &lt;img&gt;) are stripped too.
	 *
	 * @param mixed $value Field value.
	 *
	 * @return mixed Sanitized value.
	 */
	public static function strip_all_tags( $value ) {
		if ( ! is_string( $value ) ) {
			return $value;
		}

		$decoded  = $value;
		$previous = '';
		$limit    = 0;
		while ( $previous !== $decoded && $limit < 10 ) {
			$previous = $decoded;
			$decoded  = html_entity_decode( $decoded, ENT_QUOTES, 'UTF-8' );
			++$limit;
		}

		return wp_filter_nohtml_kses( $decoded );
	}

	/**
	 * Sanitize the focus keyword field.
	 *
	 * Removes [ ] { } " \ so Tagify can never JSON.parse() the value.
	 *
	 * @param mixed $value Field value.
	 *
	 * @return string Sanitized comma-separated keywords.
	 */
	public static function sanitize_focus_keyword( $value ) {
		if ( is_array( $value ) ) {
			$value = implode( ',', $value );
		}

		if ( ! is_string( $value ) ) {
			return '';
		}

		$keywords = array_map(
			static function ( $keyword ) {
				$keyword = preg_replace( '/[\[\]{}"\\\\]/', '', (string) $keyword );
				return trim( sanitize_text_field( $keyword ) );
			},
			explode( ',', $value )
		);

		$keywords = array_filter(
			$keywords,
			static function ( $keyword ) {
				return '' !== $keyword;
			}
		);

		return implode( ',', $keywords );
	}
}
