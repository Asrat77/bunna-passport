class Console::UsersController < Console::BaseController
  before_action :set_user, only: %i[ show update ]

  def index
    @users = User.order(created_at: :desc)
    @users = @users.where(trust_level: params[:trust_level]) if params[:trust_level].present?
  end

  def show
  end

  def update
    @user.grant_trust!(params.expect(user: [ :trust_level ])[:trust_level])
    redirect_to console_user_path(@user), notice: "Trust level updated. It stays at least this until a report against them is upheld."
  end

  private
    def set_user
      @user = User.find(params[:id])
    end
end
