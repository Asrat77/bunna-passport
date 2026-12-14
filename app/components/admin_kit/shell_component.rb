# The frame around every console screen: a sidebar with grouped navigation and
# live badges (a drawer on phones), a sticky top bar with breadcrumbs and the
# Ctrl/Cmd+K search, toasts for the flash, and the page itself as content.
module AdminKit
  class ShellComponent < BaseComponent
    def initialize(navigation:, current_path:, brand:, user_name:, sign_out_path:, subtitle: "Admin console",
                   search_url: nil, search_placeholder: "Search…", leaf: nil, flash: {})
      @navigation = navigation
      @current_path = current_path
      @brand = brand
      @subtitle = subtitle
      @user_name = user_name.to_s
      @sign_out_path = sign_out_path
      @search_url = search_url
      @search_placeholder = search_placeholder
      @leaf = leaf
      @flash = flash
    end

    private
      attr_reader :navigation, :brand, :subtitle, :user_name, :sign_out_path, :search_url, :search_placeholder

      def current_item
        @current_item ||= navigation.current(@current_path)
      end

      def crumbs
        navigation.crumbs(@current_path, leaf: @leaf)
      end

      def initial
        user_name.strip[0]&.upcase || "?"
      end

      def toasts
        @flash.to_h.filter_map do |kind, message|
          next if message.blank?

          { tone: kind.to_s == "notice" ? :success : :error, message: message }
        end
      end
  end
end
