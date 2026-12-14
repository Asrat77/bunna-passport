class Console::BaseController < ApplicationController
  before_action :require_moderator
  before_action { Current.source = "console" }

  private
    def require_moderator
      head :forbidden unless Current.user&.moderator?
    end
end
