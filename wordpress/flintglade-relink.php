<?php
/**
 * Plugin Name: Flintglade Relink
 * Description: Puts working links back where Amazon product boxes went blank and old bookshop links stopped paying. Keeps your own tag.
 * Version: 0.1.4
 * Author: Flintglade
 * License: MIT
 * License URI: https://opensource.org/license/mit
 * Plugin URI: https://flintglade-tools.github.io/relink/
 * Update URI: https://github.com/flintglade-tools/relink
 * Requires at least: 5.2
 * Requires PHP: 7.0
 */
defined('ABSPATH') || exit;

add_action('wp_enqueue_scripts', function () {
    wp_enqueue_script('relink', plugins_url('relink.js', __FILE__), [], '0.1.4', true);
});

// The script reads the Bookshop number from its own tag.
add_filter('script_loader_tag', function ($tag, $handle) {
    $id = get_option('relink_bookshop');
    return $handle === 'relink' && $id ? str_replace(' src=', ' data-bookshop="' . esc_attr($id) . '" src=', $tag) : $tag;
}, 10, 2);

add_action('admin_init', function () {
    register_setting('general', 'relink_bookshop', ['sanitize_callback' => function ($v) { return preg_replace('/\D/', '', (string) $v); }]);
    add_settings_field('relink_bookshop', 'Bookshop.org affiliate number', function () {
        printf('<input name="relink_bookshop" id="relink_bookshop" inputmode="numeric" value="%s"><p class="description">Optional. Relink uses it to repair old IndieBound and Book Depository links.</p>', esc_attr(get_option('relink_bookshop')));
    }, 'general', 'default', ['label_for' => 'relink_bookshop']);
});
