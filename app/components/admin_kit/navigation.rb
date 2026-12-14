# The sidebar's groups and items, and the breadcrumb trail for a path. One
# definition so the sidebar, top bar, search and page titles agree. The app
# builds it (see Console::NavigationHelper); badges are counts or nil.
module AdminKit
  class Navigation
    Item = Data.define(:label, :href, :icon, :badge, :badge_tone) do
      def initialize(label:, href:, icon:, badge: nil, badge_tone: :accent)
        super
      end
    end
    Group = Data.define(:label, :items)
    Crumb = Data.define(:label, :href)

    attr_reader :groups, :root

    def initialize(root:, root_label: "Console")
      @root = root
      @root_label = root_label
      @groups = []
      @extras = []
    end

    def group(label)
      items = []
      yield ItemCollector.new(items)
      @groups << Group.new(label: label, items: items)
      self
    end

    # Reachable pages that don't get a sidebar entry (the UI kit, say), so
    # their breadcrumbs still read well.
    def extra(label:, href:, icon: :layers)
      @extras << Item.new(label: label, href: href, icon: icon)
      self
    end

    def items
      groups.flat_map(&:items)
    end

    # The item a path belongs to: the longest href that is the path or a parent of it.
    def current(path)
      path = path.to_s.split("?").first.chomp("/")
      (items + @extras).select { |item| matches?(item.href, path) }.max_by { |item| item.href.length }
    end

    # "Console › People › Abebe": `leaf` names the last step on a detail page.
    def crumbs(path, leaf: nil)
      trail = [ Crumb.new(label: @root_label, href: root) ]
      item = current(path)
      return trail unless item
      return [ trail.first, Crumb.new(label: item.label, href: nil) ] if item.href == root && leaf.nil?

      trail << Crumb.new(label: item.label, href: leaf ? item.href : nil) unless item.href == root
      trail << Crumb.new(label: leaf, href: nil) if leaf
      trail
    end

    private
      def matches?(href, path)
        href == root ? path == root : (path == href || path.start_with?("#{href}/"))
      end

      class ItemCollector
        def initialize(items)
          @items = items
        end

        def item(label, href, icon:, badge: nil, badge_tone: :accent)
          @items << Item.new(label: label, href: href, icon: icon, badge: badge&.positive? ? badge : nil, badge_tone: badge_tone)
        end
      end
  end
end
