# Shared bits for the admin kit's components. Every kit class name starts with
# "ak-" and every colour comes from the --ak-* variables in admin_kit.css, so
# the kit can be dropped into another app and re-themed there.
module AdminKit
  class BaseComponent < ViewComponent::Base
    private
      def class_names(*names)
        helpers.class_names(*names)
      end

      def icon(name, **options)
        render AdminKit::IconComponent.new(name, **options)
      end
  end
end
