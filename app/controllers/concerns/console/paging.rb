# Offset paging for console lists: sets @total, @pages and @page and returns
# the page's rows. Pair with AdminKit::PagerComponent.
module Console::Paging
  private
    def paginate(scope, per_page: 50)
      @total = scope.count
      @pages = [ (@total / per_page.to_f).ceil, 1 ].max
      @page = params[:page].to_i.clamp(1, @pages)
      scope.offset((@page - 1) * per_page).limit(per_page)
    end

    # The reason a moderator typed in a confirm dialog, if any.
    def decision_reason
      [ params[:preset], params[:reason] ].map { |part| part.to_s.strip }.compact_blank.join(" ").first(500).presence
    end
end
